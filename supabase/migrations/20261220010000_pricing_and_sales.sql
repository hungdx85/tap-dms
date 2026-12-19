-- All writes are mediated by a checked RPC. A revision never mutates old lines.
do $install$
begin
create table tap_private.preview_roles(
  user_id uuid primary key references public.profiles(id),
  role_name text not null check(role_name in ('sales','manager'))
);
insert into tap_private.preview_roles select id,'sales' from public.profiles
where is_active and encode(sha256(convert_to(id::text,'UTF8')),'hex')='b0e4a8b791bd99d7a2443989250f456360597f8942ac5dcd8210e1a152188800';
if not found then raise exception 'Missing approved sales profile'; end if;
alter table tap_private.preview_roles enable row level security;
revoke all on tap_private.preview_roles from public,anon,authenticated;

create function public.preview_role() returns text language sql stable security definer set search_path='' as $$
  select r.role_name from tap_private.preview_roles r join public.profiles p on p.id=r.user_id
  where r.user_id=auth.uid() and auth.role()='authenticated' and p.is_active
$$;
revoke all on function public.preview_role() from public,anon,authenticated;
grant execute on function public.preview_role() to authenticated;
create or replace function tap_private.allowed() returns boolean language sql stable security definer set search_path='' as $$
  select public.preview_role() is not null
$$;

create table public.price_lists(
  id uuid primary key default gen_random_uuid(),
  code text unique not null check(btrim(code)<>''),
  name text not null check(btrim(name)<>''),
  scope_type text not null,
  dealer_group_id uuid references public.dealer_groups,
  dealer_id uuid references public.dealers,
  check((scope_type='standard' and dealer_group_id is null and dealer_id is null)
    or (scope_type='dealer' and dealer_id is not null and dealer_group_id is null)
    or (scope_type='dealer_group' and dealer_group_id is not null and dealer_id is null)),
  valid_from date not null, valid_until date check(valid_until>=valid_from),
  is_active boolean not null default true, notes text,
  created_by uuid not null references public.profiles,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.price_list_items(
  id uuid primary key default gen_random_uuid(),
  price_list_id uuid not null references public.price_lists,
  product_id uuid not null references public.products,
  min_quantity integer not null check(min_quantity>0),
  unit_price numeric(15,0) not null check(unit_price>=0 and unit_price<'Infinity'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(price_list_id,product_id,min_quantity)
);
create index price_product on public.price_list_items(product_id,min_quantity);
create sequence tap_private.qt_seq;
create sequence tap_private.so_seq;
revoke all on sequence tap_private.qt_seq,tap_private.so_seq from public,anon,authenticated;

create function tap_private.next_doc(kind text) returns text language sql volatile set search_path='' as $$
  select kind||'-'||lpad(n, greatest(5,length(n)), '0') from
  (select nextval(case when kind='QT' then 'tap_private.qt_seq'::regclass else 'tap_private.so_seq'::regclass end)::text n) s
$$;
revoke all on function tap_private.next_doc(text) from public,anon,authenticated;

create table public.quotations(
  id uuid primary key default gen_random_uuid(),
  number text not null unique default tap_private.next_doc('QT'),
  dealer_id uuid not null references public.dealers,
  sales_rep_id uuid not null references public.profiles,
  document_date date not null,
  expires_on date not null check(expires_on>=document_date), sent_at timestamptz, accepted_at timestamptz,
  dealer_name text not null, contact text not null, address text not null,
  payment_method text not null check(payment_method in ('cash','bank_transfer','credit','cod')),
  payment_term_days integer not null check(payment_term_days>=0),
  subtotal numeric(15,0) not null default 0, vat_amount numeric(15,0) not null default 0,
  grand_total numeric(15,0) not null default 0 check(grand_total=subtotal+vat_amount),
  revision integer not null default 1,
  status text not null default 'draft' check(status in ('draft','cancelled','sent','accepted','expired','rejected','converted')),
  notes text, created_by uuid not null references public.profiles,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index quotations_dealer on public.quotations(dealer_id,status);
create table public.quotation_items(
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.quotations,
  revision integer not null, product_id uuid not null references public.products,
  sku text not null, name text not null, unit text not null,
  quantity integer not null check(quantity>0),
  system_price numeric(15,0) not null check(system_price>=0),
  unit_price numeric(15,0) not null check(unit_price>=0),
  price_list_id uuid not null references public.price_lists, price_code text not null,
  min_quantity integer not null, vat_rate numeric(5,2) not null check(vat_rate between 0 and 100),
  subtotal numeric(15,0) not null check(subtotal=quantity*unit_price),
  vat_amount numeric(15,0) not null check(vat_amount=round(subtotal*vat_rate/100)),
  line_total numeric(15,0) not null check(line_total=subtotal+vat_amount),
  
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(document_id,revision,product_id)
);

create table public.sales_orders(
  id uuid primary key default gen_random_uuid(),
  number text not null unique default tap_private.next_doc('SO'),
  dealer_id uuid not null references public.dealers,
  sales_rep_id uuid not null references public.profiles,
  document_date date not null,
  quotation_id uuid unique references public.quotations, confirmed_at timestamptz,
  dealer_name text not null, contact text not null, address text not null,
  payment_method text not null check(payment_method in ('cash','bank_transfer','credit','cod')),
  payment_term_days integer not null check(payment_term_days>=0),
  subtotal numeric(15,0) not null default 0, vat_amount numeric(15,0) not null default 0,
  grand_total numeric(15,0) not null default 0 check(grand_total=subtotal+vat_amount),
  revision integer not null default 1,
  status text not null default 'draft' check(status in ('draft','cancelled','pending_price_approval','confirmed','processing','shipping','completed')),
  notes text, created_by uuid not null references public.profiles,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index sales_orders_dealer on public.sales_orders(dealer_id,status);
create table public.sales_order_items(
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.sales_orders,
  revision integer not null, product_id uuid not null references public.products,
  sku text not null, name text not null, unit text not null,
  quantity integer not null check(quantity>0),
  system_price numeric(15,0) not null check(system_price>=0),
  unit_price numeric(15,0) not null check(unit_price>=0),
  price_list_id uuid not null references public.price_lists, price_code text not null,
  min_quantity integer not null, vat_rate numeric(5,2) not null check(vat_rate between 0 and 100),
  subtotal numeric(15,0) not null check(subtotal=quantity*unit_price),
  vat_amount numeric(15,0) not null check(vat_amount=round(subtotal*vat_rate/100)),
  line_total numeric(15,0) not null check(line_total=subtotal+vat_amount),
  source_item_id uuid unique references public.quotation_items,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(document_id,revision,product_id)
);
create table public.price_approvals(
  id uuid primary key default gen_random_uuid(),
  quotation_item_id uuid unique references public.quotation_items,
  sales_order_item_id uuid unique references public.sales_order_items,
  check(num_nonnulls(quotation_item_id,sales_order_item_id)=1),
  document_number text not null, dealer_id uuid not null references public.dealers,
  dealer_name text not null, product_id uuid not null references public.products,
  product_name text not null, quantity integer not null check(quantity>0),
  system_price numeric(15,0) not null, proposed_price numeric(15,0) not null check(proposed_price<>system_price),
  reason text not null check(btrim(reason)<>''),
  requested_by uuid not null references public.profiles, requested_at timestamptz not null default now(),
  status text not null default 'pending' check(status in ('pending','approved','rejected','superseded')),
  reviewed_by uuid references public.profiles check(reviewed_by<>requested_by),
  reviewed_at timestamptz, review_notes text,
  check((status in ('approved','rejected'))=(reviewed_by is not null and reviewed_at is not null)),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index approvals_queue on public.price_approvals(status,requested_at);
alter table public.price_lists enable row level security;
revoke all on public.price_lists from public,anon,authenticated;
grant select on public.price_lists to authenticated;
create policy preview on public.price_lists for select to authenticated using ((select tap_private.allowed()));
create trigger touch before update on public.price_lists for each row execute function tap_private.touch();
alter table public.price_list_items enable row level security;
revoke all on public.price_list_items from public,anon,authenticated;
grant select on public.price_list_items to authenticated;
create policy preview on public.price_list_items for select to authenticated using ((select tap_private.allowed()));
create trigger touch before update on public.price_list_items for each row execute function tap_private.touch();
alter table public.quotations enable row level security;
revoke all on public.quotations from public,anon,authenticated;
grant select on public.quotations to authenticated;
create policy preview on public.quotations for select to authenticated using ((select tap_private.allowed()));
create trigger touch before update on public.quotations for each row execute function tap_private.touch();
alter table public.quotation_items enable row level security;
revoke all on public.quotation_items from public,anon,authenticated;
grant select on public.quotation_items to authenticated;
create policy preview on public.quotation_items for select to authenticated using ((select tap_private.allowed()));
create trigger touch before update on public.quotation_items for each row execute function tap_private.touch();
alter table public.sales_orders enable row level security;
revoke all on public.sales_orders from public,anon,authenticated;
grant select on public.sales_orders to authenticated;
create policy preview on public.sales_orders for select to authenticated using ((select tap_private.allowed()));
create trigger touch before update on public.sales_orders for each row execute function tap_private.touch();
alter table public.sales_order_items enable row level security;
revoke all on public.sales_order_items from public,anon,authenticated;
grant select on public.sales_order_items to authenticated;
create policy preview on public.sales_order_items for select to authenticated using ((select tap_private.allowed()));
create trigger touch before update on public.sales_order_items for each row execute function tap_private.touch();
alter table public.price_approvals enable row level security;
revoke all on public.price_approvals from public,anon,authenticated;
grant select on public.price_approvals to authenticated;
create policy preview on public.price_approvals for select to authenticated using ((select tap_private.allowed()));
create trigger touch before update on public.price_approvals for each row execute function tap_private.touch();
-- Priority: dealer > active group > standard, largest eligible tier, latest start,
-- finally ascending unique list code. No arbitrary row-order tie breaks.
create function tap_private.resolve_price(buyer uuid, article uuid, qty integer, as_of date)
returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('price_list_id',l.id,'price_code',l.code,'min_quantity',i.min_quantity,
    'system_price',i.unit_price,'scope_type',l.scope_type)
  from public.price_list_items i join public.price_lists l on l.id=i.price_list_id
  join public.products p on p.id=i.product_id and p.is_active
  join public.dealers d on d.id=buyer and d.is_active
  left join public.dealer_groups g on g.id=d.dealer_group_id and g.is_active
  where i.product_id=article and i.is_active and l.is_active and i.min_quantity<=qty
    and l.valid_from<=as_of and (l.valid_until is null or l.valid_until>=as_of)
    and (l.scope_type='standard' or l.dealer_id=d.id or l.dealer_group_id=g.id)
  order by case l.scope_type when 'dealer' then 1 when 'dealer_group' then 2 else 3 end,
    i.min_quantity desc,l.valid_from desc,l.code collate "C"
  limit 1
$$;
revoke all on function tap_private.resolve_price(uuid,uuid,integer,date) from public,anon,authenticated;

create function tap_private.save_prices(payload jsonb, actor uuid) returns uuid
language plpgsql set search_path='' as $$
declare
  list_id uuid:=(payload->>'id')::uuid;
  target uuid:=(payload->>'target')::uuid;
  scope text:=payload->>'scope_type';
  start_date date:=(payload->>'valid_from')::date;
  end_date date:=(payload->>'valid_until')::date;
  enabled boolean:=(payload->>'is_active')::boolean;
  title text:=btrim(payload->>'name');
  entry jsonb;
begin
  if coalesce(jsonb_array_length(payload->'items'),0)=0 or start_date>end_date then
    raise exception 'Cần mức giá và thời gian hiệu lực hợp lệ.';
  end if;
  if enabled and ((scope='dealer' and not exists(select from public.dealers where id=target and is_active))
    or (scope='dealer_group' and not exists(select from public.dealer_groups where id=target and is_active))) then
    raise exception 'Đối tượng áp dụng không hoạt động.';
  end if;
  if list_id is null then
    insert into public.price_lists(code,name,scope_type,dealer_id,dealer_group_id,valid_from,valid_until,is_active,notes,created_by)
    values(upper(btrim(payload->>'code')),title,scope,case when scope='dealer' then target end,
      case when scope='dealer_group' then target end,start_date,end_date,enabled,payload->>'notes',actor)
    returning id into list_id;
  else
    update public.price_lists set name=title, scope_type=scope,
      dealer_id=case when scope='dealer' then target end,
      dealer_group_id=case when scope='dealer_group' then target end,
      valid_from=start_date,valid_until=end_date,is_active=enabled,notes=payload->>'notes'
    where id=list_id and updated_at=(payload->>'updated_at')::timestamptz;
    if not found then raise exception 'Bảng giá đã thay đổi. Hãy tải lại.'; end if;
    update public.price_list_items set is_active=false where price_list_id=list_id;
  end if;
  if exists(select from jsonb_array_elements(payload->'items') e
    group by (e->>'product_id')::uuid,(e->>'min_quantity')::integer having count(*)>1) then
    raise exception 'Trùng sản phẩm và mức số lượng.';
  end if;
  for entry in select value from jsonb_array_elements(payload->'items') loop
    if not coalesce(entry->>'unit_price' ~ '^[0-9]{1,15}$',false) then raise exception 'Đơn giá VND không hợp lệ.'; end if;
    insert into public.price_list_items(price_list_id,product_id,min_quantity,unit_price)
    values(list_id,(entry->>'product_id')::uuid,(entry->>'min_quantity')::integer,(entry->>'unit_price')::numeric)
    on conflict(price_list_id,product_id,min_quantity) do update set unit_price=excluded.unit_price,is_active=true;
  end loop;
  return list_id;
end
$$;
revoke all on function tap_private.save_prices(jsonb,uuid) from public,anon,authenticated;

create function public.sales_action(op text, payload jsonb)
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
    if access_role<>'manager' then raise insufficient_privilege; end if;
    for line in select value from jsonb_array_elements(payload->'lists') loop
      result:=result||jsonb_build_array(tap_private.save_prices(line,actor));
    end loop;
    return result;
  end if;
  if op in ('approve','reject_price') then
    if access_role<>'manager' then raise insufficient_privilege; end if;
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
  if access_role<>'sales' or coalesce(payload->>'kind','') not in ('QT','SO') then raise insufficient_privilege; end if;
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
revoke all on function public.sales_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.sales_action(text,jsonb) to authenticated;
end
$install$;
