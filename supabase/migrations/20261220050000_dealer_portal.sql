-- Only the public wrappers derive identity. No client can choose a buyer.
do $install$
begin
create table tap_private.dealer_accounts(
 user_id uuid primary key references auth.users,
 dealer_id uuid not null unique references public.dealers,
 enabled boolean not null default true,
 cart jsonb not null default '{}', version uuid not null default gen_random_uuid()
);
alter table tap_private.dealer_accounts enable row level security;
revoke all on tap_private.dealer_accounts from public,anon,authenticated,service_role;

alter table public.products add column portal_visible boolean not null default true;
alter table public.sales_orders drop constraint sales_orders_status_check,
 add constraint sales_orders_status_check check(status in ('draft','cancelled','pending_price_approval','confirmed','processing','shipping','completed','pending_sales','rejected')),
 add column order_source text not null default 'internal',
 add column submitted_by uuid references auth.users,
 add column submitted_at timestamptz,
 add column request_key uuid,
 add column rejection_reason text,
 add constraint online_request unique(dealer_id,request_key),
 add constraint order_origin check(
 (order_source='internal' and submitted_by is null and status not in ('pending_sales','rejected')) or
 (order_source='portal' and submitted_by is not null and submitted_at is not null and request_key is not null
 and created_by=sales_rep_id and status not in ('draft','pending_price_approval')));

create function public.dealer_access(op text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare buyer uuid:=(payload->>'id')::uuid; target uuid;
begin
 if public.preview_identity()->>'role' is distinct from 'admin' then raise insufficient_privilege; end if;
 if op='link' then
   target:=(payload->>'uid')::uuid;
   if not exists(select from auth.users where id=target and email_confirmed_at is not null and deleted_at is null
     and (banned_until is null or banned_until<=now())) or exists(select from public.profiles where id=target)
     then raise exception 'Tài khoản chưa xác minh hoặc thuộc nhân viên.'; end if;
   insert into tap_private.dealer_accounts(user_id,dealer_id) values(target,buyer);
 elsif op in ('activate','revoke') then
   update tap_private.dealer_accounts set enabled=op='activate' where dealer_id=buyer;
 elsif op is distinct from 'status' then raise insufficient_privilege;
 end if;
 return (select jsonb_build_object('email',u.email,'enabled',a.enabled,'active',d.is_active)
   from tap_private.dealer_accounts a join auth.users u on u.id=a.user_id join public.dealers d on d.id=a.dealer_id where dealer_id=buyer);
exception when unique_violation then raise exception 'Đại lý hoặc tài khoản đã được liên kết.';
end $$;

create function public.portal_identity() returns uuid
language sql stable security definer set search_path='' as $$
 select a.dealer_id from tap_private.dealer_accounts a join public.dealers d on d.id=a.dealer_id
 join auth.sessions s on s.user_id=a.user_id join auth.users u on u.id=a.user_id
 where a.user_id=auth.uid() and auth.role()='authenticated' and d.is_active and a.enabled
 and s.id=(auth.jwt()->>'session_id')::uuid and (s.not_after is null or s.not_after>now())
 and u.deleted_at is null and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
 and not exists(select from public.profiles where id=a.user_id)
$$;

create function tap_private.portal_image(path text) returns boolean
language sql stable security definer set search_path='' as $$
 select public.portal_identity() is not null and exists(select from public.product_images i
 join public.products p on p.id=i.product_id where i.object_path=path and p.is_active and p.portal_visible)
$$;
revoke all on function tap_private.portal_image(text) from public,anon,authenticated,service_role;
grant execute on function tap_private.portal_image(text) to authenticated;
create policy dealer_gallery on storage.objects for select to authenticated
 using(bucket_id='product-images' and tap_private.portal_image(name));

create function tap_private.shop(buyer uuid, actor uuid, op text, payload jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 today date:=(statement_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
 customer public.dealers; account tap_private.dealer_accounts; item record; product public.products;
 target uuid; price jsonb; net numeric; tax numeric; amount numeric; qty integer;
 method text:=payload->>'payment'; note text:=payload->>'note'; basket jsonb:=payload->'cart';
begin
 if op='checkout' then perform pg_advisory_xact_lock(500015); end if;
 select * into strict customer from public.dealers where id=buyer and is_active for share;
 select * into strict account from tap_private.dealer_accounts where dealer_id=buyer and user_id=actor and enabled for update;
 if op='view' then
   return jsonb_build_object(
    'profile',(select jsonb_build_object('name',customer.name,'code',customer.code,'contact',customer.contact_name,
     'phone',customer.phone,'email',u.email,'address',concat_ws(', ',customer.address,nullif(customer.ward,''),customer.province),
     'sales',p.full_name,'salesPhone',p.phone,'salesEmail',p.email,'days',coalesce(customer.payment_term_days,0))
     from public.profiles p,auth.users u where p.id=customer.sales_rep_id and u.id=actor),
    'cart',account.cart,'version',account.version,
    'products',coalesce((select jsonb_agg(x order by x.sku) from (
      select p.id,p.sku,p.name,p.model,p.unit,p.warranty_months,p.specifications,p.origin,b.name brand,c.name category,
      exists(select from public.inventory_balances s where s.product_id=p.id and s.available_quantity>0) available,
      array(select i.object_path from public.product_images i where i.product_id=p.id order by i.is_primary desc,i.position) images,
      coalesce((select jsonb_agg(jsonb_build_object('min',q,'price',v) order by q) from (
        select q,v,lag(v) over(order by q) prev from (
          select q,(tap_private.resolve_price(buyer,p.id,q,today)->>'system_price')::numeric v from (
            select distinct min_quantity q from public.price_list_items where product_id=p.id and is_active
          ) breaks
        ) resolved
      ) tiers where v is not null and v is distinct from prev),'[]') tiers
      from public.products p join public.brands b on b.id=p.brand_id join public.categories c on c.id=p.category_id
      where p.is_active and p.portal_visible
    ) x),'[]'),
    'orders',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'number',o.number,'date',o.submitted_at,
      'status',o.status,'confirmed',o.confirmed_at,'address',o.address,'payment',o.payment_method,'reason',o.rejection_reason,
      'net',o.subtotal,'vat',o.vat_amount,'total',o.grand_total,'note',o.notes,
      'lines',(select jsonb_agg(jsonb_build_object('id',i.product_id,'sku',i.sku,'name',i.name,'qty',i.quantity,
        'price',i.unit_price,'total',i.line_total,'waiting',coalesce(r.status='active' and r.backorder_quantity>0,false)) order by i.sku)
        from public.sales_order_items i left join public.stock_reservations r on r.sales_order_item_id=i.id
        where i.document_id=o.id and i.revision=o.revision)) order by o.submitted_at desc)
      from public.sales_orders o where o.dealer_id=buyer and o.order_source='portal'),'[]'));
 end if;
 if op='checkout' then
   select id into target from public.sales_orders where dealer_id=buyer and request_key=(payload->>'version')::uuid;
   if found then return to_jsonb(target); end if;
 end if;
 if account.version is distinct from (payload->>'version')::uuid then raise exception 'Giỏ hàng đã thay đổi. Vui lòng tải lại.'; end if;
 if op='cart' then
   if jsonb_typeof(basket) is distinct from 'object' or octet_length(basket::text)>6000 or
      (select count(*) from jsonb_each(basket))>100 then raise exception 'Giỏ hàng không hợp lệ.'; end if;
   for item in select * from jsonb_each(basket) loop
     if item.value::text !~ '^[1-9][0-9]{0,5}$' or not exists(select from public.products p where p.id::text=item.key and p.is_active and p.portal_visible)
       then raise exception 'Sản phẩm hoặc số lượng không hợp lệ.'; end if;
   end loop;
   update tap_private.dealer_accounts set cart=basket,version=gen_random_uuid() where user_id=actor returning version into target;
   return to_jsonb(target);
 end if;
 if op is distinct from 'checkout' then raise insufficient_privilege; end if;
 if account.cart='{}' or method is null or method not in ('cash','bank_transfer','credit','cod') or length(note)>1000
   or (method='credit' and coalesce(customer.payment_term_days,0)<=0) then raise exception 'Kiểm tra giỏ hàng và thanh toán.'; end if;
 if not exists(select from public.profiles p join tap_private.preview_roles r on r.user_id=p.id
   where p.id=customer.sales_rep_id and p.is_active and r.role_name='sales') then raise exception 'Vui lòng liên hệ TAP để phân công nhân viên.'; end if;
 -- created_by is the internal workflow owner. submitted_by records the actual buyer.
 insert into public.sales_orders(dealer_id,sales_rep_id,document_date,dealer_name,contact,address,payment_method,
   payment_term_days,notes,created_by,status,order_source,submitted_by,submitted_at,request_key)
 values(buyer,customer.sales_rep_id,today,customer.name,concat_ws(' · ',customer.contact_name,customer.phone,customer.email),
   concat_ws(', ',customer.address,nullif(customer.ward,''),customer.province),method,
   case when method='credit' then customer.payment_term_days else 0 end,note,customer.sales_rep_id,'pending_sales','portal',actor,now(),account.version)
 returning id into target;
 for item in select * from jsonb_each_text(account.cart) loop
   qty:=item.value::integer;
   select * into product from public.products where id=item.key::uuid and is_active and portal_visible for share;
   if not found or qty not between 1 and 999999 then raise exception 'Sản phẩm hoặc số lượng không hợp lệ.'; end if;
   price:=tap_private.resolve_price(buyer,product.id,qty,today);
   amount:=(price->>'system_price')::numeric;
   if amount is null or to_jsonb(amount) is distinct from payload->'prices'->item.key then
      raise exception 'Giá đã thay đổi hoặc hết hiệu lực. Vui lòng tải lại.'; end if;
   net:=qty*amount; tax:=round(net*10/100);
   insert into public.sales_order_items(document_id,revision,product_id,sku,name,unit,quantity,system_price,unit_price,
     price_list_id,price_code,min_quantity,vat_rate,subtotal,vat_amount,line_total)
   values(target,1,product.id,product.sku,product.name,product.unit,qty,amount,amount,(price->>'price_list_id')::uuid,
     price->>'price_code',(price->>'min_quantity')::integer,10,net,tax,net+tax);
 end loop;
 update public.sales_orders set subtotal=t.n,vat_amount=t.v,grand_total=t.n+t.v from
  (select sum(subtotal) n,sum(vat_amount) v from public.sales_order_items where document_id=target) t where id=target;
 update tap_private.dealer_accounts set cart='{}',version=gen_random_uuid() where user_id=actor;
 return to_jsonb(target);
end $$;
revoke all on function tap_private.shop(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;

create function public.portal_action(op text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare buyer uuid:=public.portal_identity();
begin
 if buyer is null then raise insufficient_privilege; end if;
 return tap_private.shop(buyer,auth.uid(),op,payload);
end $$;

create function public.review_online_order(op text,payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare doc public.sales_orders; actor text:=public.preview_identity()->>'role';
 reason text:=nullif(btrim(payload->>'reason'),'');
begin
 if actor is null then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(500015);
 select * into doc from public.sales_orders where id=(payload->>'id')::uuid and order_source='portal' and status='pending_sales' for update;
 if not found or (actor not in ('admin','manager') and doc.sales_rep_id<>auth.uid()) then raise insufficient_privilege; end if;
 if op='reject' then
   if reason is null or length(reason)>500 then raise exception 'Cần lý do từ chối (1–500 ký tự).'; end if;
   update public.sales_orders set status='rejected',rejection_reason=reason,updated_at=now() where id=doc.id;
 elsif op='confirm' then
   if exists(select from public.sales_order_items i join public.products p on i.product_id=p.id
      where i.document_id=doc.id and (not p.portal_visible or i.unit_price<>i.system_price or i.unit_price is distinct from
       (tap_private.resolve_price(doc.dealer_id,i.product_id,i.quantity,(statement_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date)->>'system_price')::numeric))
     then raise exception 'Giá hoặc sản phẩm đã thay đổi. Từ chối và yêu cầu đại lý đặt lại.'; end if;
   update public.sales_orders set status='confirmed',confirmed_at=now(),updated_at=now() where id=doc.id;
 else raise insufficient_privilege; end if;
 return doc.id;
end $$;
revoke all on function public.portal_identity(),public.dealer_access(text,jsonb),public.portal_action(text,jsonb),public.review_online_order(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.portal_identity(),public.dealer_access(text,jsonb),public.portal_action(text,jsonb),public.review_online_order(text,jsonb) to authenticated;

create or replace function public.preview_store(op text, proof text, owner_id uuid default null,
  ciphertext text default null, next_proof text default null) returns text
language plpgsql security definer set search_path='' as $$
declare
  k bytea:=sha256(convert_to(proof,'UTF8'));
  row_data tap_private.preview_sessions;
begin
  if proof is null or proof !~ '^[0-9a-f]{64}$' then return null; end if;
  if op='create' then
    if public.preview_identity() is null and public.portal_identity() is null then raise insufficient_privilege; end if;
    delete from tap_private.preview_sessions where expires_at<=clock_timestamp();
    insert into tap_private.preview_sessions(lookup_hash,sealed) values(k,ciphertext);
    return 'ok';
  end if;

  if op='read' then
    select * into row_data from tap_private.preview_sessions where lookup_hash=k;
    if not found then return null; end if;
    if row_data.expires_at<=clock_timestamp() then
      delete from tap_private.preview_sessions where lookup_hash=k and expires_at<=clock_timestamp();
      return null;
    end if;
    if row_data.lease_until>clock_timestamp() then return 'busy'; end if;
    return row_data.sealed;
  end if;

  if owner_id is null then return null; end if;
  if op='claim' then
    update tap_private.preview_sessions set lease=owner_id,lease_until=clock_timestamp()+interval '45 seconds'
      where lookup_hash=k and expires_at>clock_timestamp() and (lease_until is null or lease_until<=clock_timestamp())
      returning * into row_data;
    if found then return row_data.sealed; end if;
    if exists(select from tap_private.preview_sessions where lookup_hash=k and expires_at>clock_timestamp()) then return 'busy'; end if;
    return null;
  elsif op='close' then
    delete from tap_private.preview_sessions where lookup_hash=k and lease=owner_id and lease_until>clock_timestamp();
  elsif op='save' then
    if next_proof is null or next_proof !~ '^[0-9a-f]{64}$' then return null; end if;
    update tap_private.preview_sessions set lookup_hash=sha256(convert_to(next_proof,'UTF8')),
      sealed=ciphertext,lease=null,lease_until=null
      where lookup_hash=k and lease=owner_id and lease_until>clock_timestamp() and expires_at>clock_timestamp();
  else return null;
  end if;
  if found then return 'ok'; end if;
  return null;
end $$;
revoke all on function public.preview_store(text,text,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.preview_store(text,text,uuid,text,text) to anon,authenticated;

create or replace function public.business_summary(date_from date,date_to date) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
begin
 if public.preview_role() is null then raise insufficient_privilege; end if;
 if date_from is null or date_to is null or date_from>date_to then raise exception 'Kỳ không hợp lệ.'; end if;
 return (
 with orders as (select * from public.sales_orders where document_date between date_from and date_to),
 valid as (select * from orders where status in ('confirmed','processing','shipping','completed')),
 items as (select i.* from public.sales_order_items i join valid o on i.document_id=o.id and i.revision=o.revision),
 stock as (select p.name,p.sku,coalesce(b.available_quantity,0) available from public.products p left join public.inventory_balances b on p.id=b.product_id where p.is_active)
 select jsonb_build_object(
 'online',(select count(*) from public.sales_orders where status='pending_sales'),
 'confirmed',coalesce((select sum(subtotal) from valid),0),
 'completed',coalesce((select sum(subtotal) from valid where status='completed'),0),
 'orders',(select count(*) from orders),
 'quotes',(select count(*) from public.quotations where document_date between date_from and date_to),
 'pending',(select count(*) from public.price_approvals where status='pending'),
 'dealers',(select count(*) from public.dealers where is_active),
 'products',(select count(*) from public.products),
 'available',coalesce((select sum(available_quantity) from public.inventory_balances),0),
 'waiting',coalesce((select sum(backorder_quantity) from public.stock_reservations),0),
 'low',(select jsonb_agg(x) from (select sku||' · '||name label,available value from stock where available<=3 order by available,sku) x),
 'statuses',(select jsonb_agg(x) from (select status label,count(*) value from orders group by status order by count(*) desc) x),
 'trend',(select jsonb_agg(x) from (select document_date label,sum(subtotal) value from valid group by document_date order by document_date) x),
 'top',(select jsonb_agg(x) from (select sku||' · '||name label,sum(quantity) value from items group by sku,name order by 2 desc,1 limit 5) x),
 'categories',(select jsonb_agg(x) from (select coalesce(c.name,'Chưa phân loại') label,sum(i.subtotal) value from items i join public.products p on i.product_id=p.id left join public.categories c on c.id=p.category_id group by 1 order by 2 desc) x),
 'clients',(select jsonb_agg(x) from (select dealer_name label,sum(subtotal) value from valid group by dealer_id,dealer_name order by 2 desc,1 limit 5) x),
 'cities',(select jsonb_agg(x) from (select d.province label,count(distinct d.id) dealers,coalesce(sum(v.subtotal),0) value from public.dealers d left join valid v on v.dealer_id=d.id group by d.province order by 3 desc,2 desc,1) x)
 ));
end $$;
end $install$;
