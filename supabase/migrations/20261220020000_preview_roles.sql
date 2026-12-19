-- Three independently authenticated preview identities. Fail closed on drift.
do $roles$
declare
  original uuid;
  supervisor uuid;
  rep uuid;
  tbl text;
begin
  lock table tap_private.preview_roles in share row exclusive mode;
  select user_id into strict original from tap_private.preview_roles
    where role_name='sales' and encode(sha256(convert_to(user_id::text,'UTF8')),'hex')='b0e4a8b791bd99d7a2443989250f456360597f8942ac5dcd8210e1a152188800';
  select user_id into strict supervisor from tap_private.preview_roles
    where role_name='manager' and encode(sha256(convert_to(user_id::text,'UTF8')),'hex')='4c4cb88b99a250a28fd2f74fe9949cee2345605fb4afaf217a20ce82f9801664';
  select id into strict rep from auth.users
    where encode(sha256(convert_to(id::text,'UTF8')),'hex')='ef41b89aac057672891f11dd8f35c1c7a9e0f8d51cef5e07af249655b2709113';
  if (select count(*) from tap_private.preview_roles)<>2 or
     (select count(*) from auth.users where id in (original,supervisor,rep)
       and email_confirmed_at is not null and deleted_at is null and not is_anonymous
       and coalesce(banned_until<=now(),true))<>3 then raise exception 'Unexpected preview identities'; end if;
  insert into public.profiles(id,full_name,email)
    select id,'Kinh doanh TAP',email from auth.users where id=rep on conflict(id) do nothing;
  if (select count(*) from public.profiles where id in (original,supervisor,rep) and is_active)<>3
    then raise exception 'Inactive profile'; end if;
  update public.profiles set full_name='Quản trị TAP' where id=original and full_name='Nhân viên TAP';
  alter table tap_private.preview_roles drop constraint preview_roles_role_name_check,
    add constraint preview_roles_role_name_check check(role_name in ('admin','manager','sales')),
    add constraint one_preview_per_role unique(role_name);
  update tap_private.preview_roles set role_name='admin' where user_id=original;
  insert into tap_private.preview_roles values(rep,'sales');

  -- Pin the original cohort, reconciliation touch window and demo markers.
  update public.dealers set sales_rep_id=rep
    where sales_rep_id=original and created_at='2026-12-19 03:32:52.142728+00'
    and updated_at between '2026-12-19 04:03:30.200199+00' and '2026-12-19 04:03:30.202086+00'
    and code ~ '^DEMO-DL-(01|02|03|04|05|06|09|10|11|12|13|14|17|18|19|21|25|26|33|34)$'
    and email like '%@example.invalid' and notes='Dữ liệu minh họa TAP · Không liên hệ';

  foreach tbl in array array['products','product_images','categories','brands','dealers','dealer_groups'] loop
    execute format('alter policy preview on public.%I using ((select public.preview_role()) in (''admin'',''manager'')) with check ((select public.preview_role()) in (''admin'',''manager''))',tbl);
    execute format('create policy preview_read on public.%I for select to authenticated using ((select tap_private.allowed()))',tbl);
  end loop;
  alter policy product_images_insert on storage.objects
    with check (bucket_id='product-images' and (select public.preview_role()) in ('admin','manager')
      and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](webp|png|jpg)$');
  alter policy product_images_delete on storage.objects
    using (bucket_id='product-images' and (select public.preview_role()) in ('admin','manager')
      and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](webp|png|jpg)$');

create or replace function public.save_product_gallery(item uuid, paths text[], cover text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if coalesce(public.preview_role(),'') not in ('admin','manager') then raise insufficient_privilege; end if;
  perform 1 from public.products where id=item for update;
  if not found or paths is null or cardinality(paths)>10 or
    (cardinality(paths)>0 and (cover is null or not (cover=any(paths)))) then
    raise exception 'invalid_gallery';
  end if;
  delete from public.product_images where product_id=item;
  insert into public.product_images(product_id, object_path, position, is_primary)
    select item, path, ord-1, path=cover from unnest(paths) with ordinality as t(path,ord);
end
$$;

create or replace function public.sales_action(op text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  access_role text:=public.preview_role();
  today date:=(statement_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
  doc_id uuid:=(payload->>'id')::uuid;
  buyer uuid:=(payload->>'dealer_id')::uuid;
  customer public.dealers;
  product public.products;
  doc record;
  ln record;
  request public.price_approvals;
  line jsonb;
  resolved jsonb;
  line_id uuid;
  new_id uuid;
  qty integer;
  base numeric;
  applied numeric;
  rate numeric;
  net numeric;
  tax numeric;
  sum_net numeric:=0;
  sum_tax numeric:=0;
  pending boolean:=false;
  quote boolean:=payload->>'kind'='QT';
  deadline date:=(payload->>'expires_on')::date;
  method text:=payload->>'payment_method';
  days integer:=(payload->>'payment_term_days')::integer;
  memo text:=payload->>'notes';
  result jsonb:='[]';
begin
  if access_role is null then raise insufficient_privilege; end if;
  if op='lookup' then
    return tap_private.resolve_price(buyer,(payload->>'product_id')::uuid,(payload->>'quantity')::integer,
       coalesce((payload->>'date')::date,today));
  end if;
  -- One short transaction per write prevents races between reviews, edits and conversion.
  perform pg_advisory_xact_lock(500015);
  if op='prices' then
    if access_role not in ('admin','manager') then raise insufficient_privilege; end if;
    for line in select value from jsonb_array_elements(payload->'lists') loop
      result:=result||jsonb_build_array(tap_private.save_prices(line,actor));
    end loop;
    return result;
  end if;
  if op in ('approve','reject_price') then
    if access_role not in ('admin','manager') then raise insufficient_privilege; end if;
    select * into strict request from public.price_approvals where id=doc_id and status='pending' for update;
    if request.requested_by=actor then raise exception 'Không được tự duyệt yêu cầu.'; end if;
    update public.price_approvals set status=case when op='approve' then 'approved' else 'rejected' end,
      reviewed_by=actor,reviewed_at=now(),review_notes=memo where id=doc_id;
    update public.sales_orders o set status='draft'
      where o.status='pending_price_approval' and exists(select from public.sales_order_items i
        where i.id=request.sales_order_item_id and i.document_id=o.id and i.revision=o.revision)
      and not exists(select from public.sales_order_items i join public.price_approvals a on a.sales_order_item_id=i.id
        where i.document_id=o.id and i.revision=o.revision and a.status='pending');
    return to_jsonb(doc_id);
  end if;
  if access_role not in ('admin','manager','sales') or coalesce(payload->>'kind','') not in ('QT','SO') then raise insufficient_privilege; end if;
  if doc_id is not null then
    if quote then
      select * into strict doc from public.quotations where id=doc_id for update;
    else
      select * into strict doc from public.sales_orders where id=doc_id for update;
    end if;
    if doc.created_by<>actor or doc.revision is distinct from (payload->>'revision')::integer then
      raise exception 'Chứng từ đã thay đổi hoặc không thuộc người dùng.';
    end if;
  elsif op is distinct from 'save' then raise exception 'Thiếu chứng từ.';
  end if;
  if op='save' then
    if coalesce(jsonb_array_length(payload->'lines'),0) not between 1 and 100 then
      raise exception 'Chọn từ 1 đến 100 sản phẩm.';
    end if;
    select * into customer from public.dealers where id=buyer and is_active for share;
    if not found then raise exception 'Đại lý không hoạt động.'; end if;
    if doc_id is not null then
      if doc.status not in ('draft','pending_price_approval') then raise exception 'Chứng từ đã khóa.'; end if;
      if not quote then
        if doc.quotation_id is not null and buyer<>doc.dealer_id then raise exception 'Không thể đổi đại lý của đơn chuyển đổi.'; end if;
      end if;
    end if;
    if quote and (deadline is null or deadline<today) then raise exception 'Hạn báo giá không hợp lệ.'; end if;
    if quote then
      if doc_id is null then
        insert into public.quotations(dealer_id,sales_rep_id,document_date,expires_on,dealer_name,contact,address,
          payment_method,payment_term_days,notes,created_by)
        values(buyer,customer.sales_rep_id,today,deadline,customer.name,concat_ws(' · ',nullif(customer.contact_name,''),nullif(customer.phone,''),nullif(customer.email,'')),
          concat_ws(', ',customer.address,nullif(customer.ward,''),customer.province),method,days,memo,actor)
        returning * into doc;
      else
        update public.price_approvals a set status='superseded'
          where a.status='pending' and a.quotation_item_id in (select id from public.quotation_items where document_id=doc_id);
        update public.quotations set dealer_id=buyer,sales_rep_id=customer.sales_rep_id,document_date=today,
          expires_on=deadline,dealer_name=customer.name,contact=concat_ws(' · ',nullif(customer.contact_name,''),nullif(customer.phone,''),nullif(customer.email,'')),
          address=concat_ws(', ',customer.address,nullif(customer.ward,''),customer.province),
          payment_method=method,payment_term_days=days,notes=memo,revision=revision+1,status='draft'
        where id=doc_id returning * into doc;
      end if;
    else
      if doc_id is null then
        insert into public.sales_orders(dealer_id,sales_rep_id,document_date,dealer_name,contact,address,
          payment_method,payment_term_days,notes,created_by)
        values(buyer,customer.sales_rep_id,today,customer.name,concat_ws(' · ',nullif(customer.contact_name,''),nullif(customer.phone,''),nullif(customer.email,'')),
          concat_ws(', ',customer.address,nullif(customer.ward,''),customer.province),method,days,memo,actor)
        returning * into doc;
      else
        update public.price_approvals a set status='superseded'
          where a.status='pending' and a.sales_order_item_id in (select id from public.sales_order_items where document_id=doc_id);
        update public.sales_orders set dealer_id=buyer,sales_rep_id=customer.sales_rep_id,document_date=today,
          dealer_name=customer.name,contact=concat_ws(' · ',nullif(customer.contact_name,''),nullif(customer.phone,''),nullif(customer.email,'')),
          address=concat_ws(', ',customer.address,nullif(customer.ward,''),customer.province),
          payment_method=method,payment_term_days=days,notes=memo,revision=revision+1,status='draft'
        where id=doc_id returning * into doc;
      end if;
    end if;
    for line in select value from jsonb_array_elements(payload->'lines') loop
      qty:=(line->>'quantity')::integer;
      select * into product from public.products where id=(line->>'product_id')::uuid and is_active for share;
      if not found or qty is null or qty<1 then raise exception 'Sản phẩm hoặc số lượng không hợp lệ.'; end if;
      resolved:=tap_private.resolve_price(buyer,product.id,qty,today);
      if resolved is null then raise exception 'Không có giá hợp lệ cho %.',product.sku; end if;
      if resolved is distinct from line->'expected' then raise exception 'Giá đã thay đổi. Tải lại và xác nhận giá mới.'; end if;
      base:=(resolved->>'system_price')::numeric;
      applied:=coalesce((line->>'unit_price')::numeric,base);
      rate:=(line->>'vat_rate')::numeric;
      if applied<>round(applied) or applied<0 or applied>999999999999999 or rate is null or rate<>round(rate,2) or rate not between 0 and 100 then
        raise exception 'Đơn giá hoặc VAT không hợp lệ.';
      end if;
      net:=qty*applied;
      tax:=round(net*rate/100);
      sum_net:=sum_net+net;
      sum_tax:=sum_tax+tax;
      if quote then
        insert into public.quotation_items(document_id,revision,product_id,sku,name,unit,quantity,
          system_price,unit_price,price_list_id,price_code,min_quantity,vat_rate,subtotal,vat_amount,line_total)
        values(doc.id,doc.revision,product.id,product.sku,product.name,product.unit,qty,base,applied,
          (resolved->>'price_list_id')::uuid,resolved->>'price_code',(resolved->>'min_quantity')::integer,rate,net,tax,net+tax)
        returning id into line_id;
      else
        insert into public.sales_order_items(document_id,revision,product_id,sku,name,unit,quantity,
          system_price,unit_price,price_list_id,price_code,min_quantity,vat_rate,subtotal,vat_amount,line_total)
        values(doc.id,doc.revision,product.id,product.sku,product.name,product.unit,qty,base,applied,
          (resolved->>'price_list_id')::uuid,resolved->>'price_code',(resolved->>'min_quantity')::integer,rate,net,tax,net+tax)
        returning id into line_id;
      end if;
      if base<>applied then
        pending:=true;
        insert into public.price_approvals(quotation_item_id,sales_order_item_id,document_number,dealer_id,dealer_name,
          product_id,product_name,quantity,system_price,proposed_price,reason,requested_by)
        values(case when quote then line_id end,case when not quote then line_id end,doc.number,buyer,customer.name,
          product.id,product.name,qty,base,applied,line->>'reason',actor);
      end if;
    end loop;
    if quote then
      update public.quotations set subtotal=sum_net,vat_amount=sum_tax,grand_total=sum_net+sum_tax where id=doc.id;
    else
      update public.sales_orders set subtotal=sum_net,vat_amount=sum_tax,grand_total=sum_net+sum_tax,
        status=case when pending then 'pending_price_approval' else 'draft' end where id=doc.id;
    end if;
    return to_jsonb(doc.id);
  end if;
  if op='cancel' and doc.status in ('draft','pending_price_approval','confirmed','sent','accepted') then
    if quote then
      update public.quotations set status='cancelled' where id=doc_id;
      update public.price_approvals set status='superseded' where status='pending' and quotation_item_id in
        (select id from public.quotation_items where document_id=doc_id);
    else
      update public.sales_orders set status='cancelled' where id=doc_id;
      update public.price_approvals set status='superseded' where status='pending' and sales_order_item_id in
        (select id from public.sales_order_items where document_id=doc_id);
    end if;
    return to_jsonb(doc_id);
  end if;
  if quote then
    if doc.expires_on<today then
      if op='expire' and doc.status in ('draft','sent','accepted') then
        update public.quotations set status='expired' where id=doc_id;
        update public.price_approvals set status='superseded' where status='pending' and quotation_item_id in
          (select id from public.quotation_items where document_id=doc_id);
        return to_jsonb(doc_id);
      end if;
      raise exception 'Báo giá đã hết hạn.';
    end if;
    if doc.status='sent' and op in ('accept','reject') then
      update public.quotations set status=case when op='accept' then 'accepted' else 'rejected' end,
        accepted_at=case when op='accept' then now() end where id=doc_id;
      return to_jsonb(doc_id);
    end if;
    if op='convert' and doc.status='accepted' then
      if not exists(select from public.dealers where id=doc.dealer_id and is_active)
        or exists(select from public.quotation_items i join public.products p on p.id=i.product_id
          where i.document_id=doc_id and i.revision=doc.revision and not p.is_active)
      then raise exception 'Đại lý hoặc sản phẩm đã ngừng hoạt động.'; end if;
      -- Conversion accepts only a reference. Subsequent edits use the ordinary revision path.
      insert into public.sales_orders(quotation_id,dealer_id,sales_rep_id,document_date,dealer_name,contact,address,
        payment_method,payment_term_days,subtotal,vat_amount,grand_total,notes,created_by)
      values(doc.id,doc.dealer_id,doc.sales_rep_id,today,doc.dealer_name,doc.contact,doc.address,
        doc.payment_method,doc.payment_term_days,doc.subtotal,doc.vat_amount,doc.grand_total,doc.notes,actor)
      returning id into new_id;
      insert into public.sales_order_items(document_id,revision,source_item_id,product_id,sku,name,unit,
        quantity,system_price,unit_price,price_list_id,price_code,min_quantity,vat_rate,subtotal,vat_amount,line_total)
      select new_id,1,id,product_id,sku,name,unit,quantity,system_price,unit_price,price_list_id,price_code,
        min_quantity,vat_rate,subtotal,vat_amount,line_total from public.quotation_items
      where document_id=doc_id and revision=doc.revision;
      update public.quotations set status='converted' where id=doc_id;
      return to_jsonb(new_id);
    end if;
  end if;
  if doc.status='draft' and ((quote and op='send') or (not quote and op='confirm')) then
    perform 1 from public.dealers where id=doc.dealer_id and is_active for share;
    if not found then raise exception 'Đại lý đã ngừng hoạt động.'; end if;
    for ln in
      select i.id,i.product_id,i.quantity,i.system_price,i.unit_price,i.price_list_id,i.min_quantity,
        a.status approval,false inherited from public.quotation_items i
        left join public.price_approvals a on a.quotation_item_id=i.id
      where quote and i.document_id=doc_id and i.revision=doc.revision
      union all
      select i.id,i.product_id,i.quantity,i.system_price,i.unit_price,i.price_list_id,i.min_quantity,
        a.status,i.source_item_id is not null from public.sales_order_items i
        left join public.price_approvals a on a.sales_order_item_id=i.id or a.quotation_item_id=i.source_item_id
      where not quote and i.document_id=doc_id and i.revision=doc.revision
    loop
      if ln.system_price<>ln.unit_price and ln.approval is distinct from 'approved' then
        raise exception 'Giá điều chỉnh chưa được duyệt.';
      end if;
      perform 1 from public.products where id=ln.product_id and is_active for share;
      resolved:=tap_private.resolve_price(doc.dealer_id,ln.product_id,ln.quantity,today);
      if resolved is null then raise exception 'Không còn giá hợp lệ cho sản phẩm.'; end if;
      if (resolved->>'system_price')::numeric<>ln.system_price or (resolved->>'price_list_id')::uuid<>ln.price_list_id
        or (resolved->>'min_quantity')::integer<>ln.min_quantity then
        if not (ln.inherited and ln.approval is not distinct from 'approved' and
          (payload->'ack'->(ln.id::text)) is not distinct from resolved) then
          raise exception 'Giá đã thay đổi. Mở lại chứng từ, kiểm tra và xác nhận giá mới.';
        end if;
      end if;
    end loop;
    if not found then raise exception 'Chứng từ trống.'; end if;
    if quote then
      update public.quotations set status='sent',sent_at=now() where id=doc_id;
    else
      update public.sales_orders set status='confirmed',confirmed_at=now() where id=doc_id;
    end if;
    return to_jsonb(doc_id);
  end if;
  raise exception 'Không thể chuyển trạng thái chứng từ.';
end
$$;

end
$roles$;
