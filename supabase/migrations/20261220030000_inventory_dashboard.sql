-- Single preview warehouse. Sales and inventory writes share the same transaction lock.
do $inventory$
declare t text;
begin
perform pg_advisory_xact_lock(500015);
create table public.warehouses(
 id uuid primary key default gen_random_uuid(), code text unique not null, name text not null,
 address text not null, is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index central_only on public.warehouses ((true));
insert into public.warehouses(code,name,address) values('TAP-01','Kho trung tâm TAP','TP. Hồ Chí Minh · Kho minh họa');

create table public.inventory_balances(
 id uuid primary key default gen_random_uuid(), warehouse_id uuid not null references public.warehouses,
 product_id uuid not null references public.products, unique(warehouse_id,product_id),
 on_hand_quantity integer not null default 0 check(on_hand_quantity>=0),
 reserved_quantity integer not null default 0 check(reserved_quantity between 0 and on_hand_quantity),
 available_quantity integer generated always as (on_hand_quantity-reserved_quantity) stored,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.stock_documents(
 id uuid primary key default gen_random_uuid(), number text unique not null,
 warehouse_id uuid not null references public.warehouses,
 document_type text not null check(document_type in ('opening_balance','receipt','issue','adjustment')),
 status text not null default 'draft' check(status in ('draft','posted','cancelled')),
 sales_order_id uuid unique references public.sales_orders,
 check((document_type='issue')=(sales_order_id is not null)),
 document_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
 notes text, created_by uuid not null references public.profiles,
 posted_by uuid references public.profiles, posted_at timestamptz,
 check((status='posted')=(posted_at is not null) and (posted_at is null)=(posted_by is null)),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index one_opening on public.stock_documents(warehouse_id) where document_type='opening_balance';
create table public.stock_document_items(
 id uuid primary key default gen_random_uuid(), document_id uuid not null references public.stock_documents,
 product_id uuid not null references public.products, unique(document_id,product_id),
 sku text not null,name text not null,unit text not null,quantity integer not null check(quantity<>0), reason text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.stock_movements(
 id uuid primary key default gen_random_uuid(), warehouse_id uuid not null references public.warehouses,
 product_id uuid not null references public.products, document_id uuid not null references public.stock_documents,
 item_id uuid unique not null references public.stock_document_items,
 quantity_change integer not null check(quantity_change<>0), movement_type text not null,
 resulting_balance integer not null check(resulting_balance>=0),
 actor uuid not null references public.profiles, created_at timestamptz not null default clock_timestamp()
);
create index movements_history on public.stock_movements(product_id,created_at desc);
create table public.stock_reservations(
 id uuid primary key default gen_random_uuid(), warehouse_id uuid not null references public.warehouses,
 product_id uuid not null references public.products, sales_order_id uuid not null references public.sales_orders,
 sales_order_item_id uuid unique not null references public.sales_order_items,
 requested_quantity integer not null check(requested_quantity>0),
 allocated_quantity integer not null default 0 check(allocated_quantity>=0),
 backorder_quantity integer not null check(backorder_quantity>=0),
 fulfilled_quantity integer not null default 0 check(fulfilled_quantity>=0),
 released_quantity integer not null default 0 check(released_quantity>=0),
 status text not null default 'active' check(status in ('active','fulfilled','released')),
 check(requested_quantity=allocated_quantity+backorder_quantity+fulfilled_quantity+released_quantity),
 check((status='active' and fulfilled_quantity+released_quantity=0) or
       (status='fulfilled' and fulfilled_quantity=requested_quantity) or
       (status='released' and released_quantity=requested_quantity)),
 confirmed_at timestamptz not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index reservation_order on public.stock_reservations(sales_order_id);
create index reservation_queue on public.stock_reservations(product_id,confirmed_at,sales_order_id) where status='active';

foreach t in array array['warehouses','inventory_balances','stock_documents','stock_document_items','stock_movements','stock_reservations'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy management on public.%I for select to authenticated using ((select public.preview_role()) in (''admin'',''manager''))',t);
 if t<>'stock_movements' then
   execute format('create trigger touch before update on public.%I for each row execute function tap_private.touch()',t);
 end if;
end loop;
create policy availability on public.inventory_balances for select to authenticated using ((select public.preview_role())='sales');
create policy warehouse_read on public.warehouses for select to authenticated using ((select public.preview_role())='sales');

-- Restrict raw financial rows as well as aggregates.
alter policy preview on public.sales_orders using ((select public.preview_role()) in ('admin','manager') or ((select public.preview_role())='sales' and created_by=(select auth.uid())));
alter policy preview on public.quotations using ((select public.preview_role()) in ('admin','manager') or ((select public.preview_role())='sales' and created_by=(select auth.uid())));
alter policy preview on public.price_approvals using ((select public.preview_role()) in ('admin','manager') or ((select public.preview_role())='sales' and requested_by=(select auth.uid())));
alter policy preview on public.sales_order_items using (exists(select from public.sales_orders o where o.id=document_id));
alter policy preview on public.quotation_items using (exists(select from public.quotations q where q.id=document_id));
create policy own_reservations on public.stock_reservations for select to authenticated using (exists(select from public.sales_orders o where o.id=sales_order_id));

create function tap_private.immutable_movement() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Sổ kho chỉ cho phép ghi thêm.'; end $$;
create trigger movement_guard before update or delete on public.stock_movements for each row execute function tap_private.immutable_movement();

create function tap_private.allocate_stock() returns void language plpgsql set search_path='' as $$
declare r record; qty integer;
begin
 for r in select * from public.stock_reservations where status='active' and backorder_quantity>0
   order by confirmed_at,sales_order_id,sales_order_item_id for update loop
   select least(available_quantity,r.backorder_quantity) into strict qty from public.inventory_balances
     where warehouse_id=r.warehouse_id and product_id=r.product_id for update;
   if qty>0 then
     update public.inventory_balances set reserved_quantity=reserved_quantity+qty where warehouse_id=r.warehouse_id and product_id=r.product_id;
     update public.stock_reservations set allocated_quantity=allocated_quantity+qty,backorder_quantity=backorder_quantity-qty where id=r.id;
   end if;
 end loop;
end $$;

create function tap_private.reserve_confirmed(target uuid) returns void language plpgsql set search_path='' as $$
declare w uuid;
begin
 select id into strict w from public.warehouses where is_active;
 insert into public.stock_reservations(warehouse_id,product_id,sales_order_id,sales_order_item_id,requested_quantity,backorder_quantity,confirmed_at)
 select w,i.product_id,o.id,i.id,i.quantity,i.quantity,o.confirmed_at
 from public.sales_orders o join public.sales_order_items i on i.document_id=o.id and i.revision=o.revision
 where o.status='confirmed' and (target is null or o.id=target) on conflict(sales_order_item_id) do nothing;
 insert into public.inventory_balances(warehouse_id,product_id)
 select distinct w,product_id from public.stock_reservations where status='active' on conflict do nothing;
 perform tap_private.allocate_stock();
end $$;

create function tap_private.sync_stock() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(500015);
 if new.status='confirmed' then
   perform tap_private.reserve_confirmed(new.id);
 elsif new.status='cancelled' then
   if old.status in ('shipping','completed') or exists(select from public.stock_documents where sales_order_id=new.id and status='posted') then
     raise exception 'Đơn đã xuất kho.';
   end if;
   update public.inventory_balances b set reserved_quantity=b.reserved_quantity-r.allocated_quantity
     from public.stock_reservations r where r.sales_order_id=new.id and r.status='active' and b.product_id=r.product_id and b.warehouse_id=r.warehouse_id;
   update public.stock_reservations set status='released',released_quantity=requested_quantity,allocated_quantity=0,backorder_quantity=0
     where sales_order_id=new.id and status='active';
   perform tap_private.allocate_stock();
 end if;
 return new;
end $$;
create trigger order_inventory after update of status on public.sales_orders for each row when(old.status is distinct from new.status) execute function tap_private.sync_stock();
perform tap_private.reserve_confirmed(null);
create function tap_private.post_stock(doc uuid,actor uuid) returns void language plpgsql set search_path='' as $$
declare d public.stock_documents; line record; balance integer;
begin
 select * into strict d from public.stock_documents where id=doc for update;
 if d.status='posted' then return; end if;
 if d.status<>'draft' or not exists(select from public.stock_document_items where document_id=doc) then raise exception 'Phiếu không hợp lệ.'; end if;
 for line in select * from public.stock_document_items where document_id=doc order by product_id loop
   if (d.document_type='adjustment' and nullif(btrim(line.reason),'') is null)
     or (d.document_type='issue' and line.quantity>=0) or (d.document_type in ('opening_balance','receipt') and line.quantity<=0)
     then raise exception 'Kiểm tra số lượng và lý do.'; end if;
   insert into public.inventory_balances(warehouse_id,product_id) values(d.warehouse_id,line.product_id) on conflict do nothing;
   update public.inventory_balances set on_hand_quantity=on_hand_quantity+line.quantity,
     reserved_quantity=reserved_quantity+case when d.document_type='issue' then line.quantity else 0 end
     where warehouse_id=d.warehouse_id and product_id=line.product_id
     and (d.document_type='issue' or available_quantity+line.quantity>=0)
     returning on_hand_quantity into balance;
   if not found then raise exception 'Không đủ tồn khả dụng cho %.',line.sku; end if;
   insert into public.stock_movements(warehouse_id,product_id,document_id,item_id,quantity_change,movement_type,resulting_balance,actor)
     values(d.warehouse_id,line.product_id,doc,line.id,line.quantity,d.document_type,balance,actor);
 end loop;
 update public.stock_documents set status='posted',posted_by=actor,posted_at=clock_timestamp() where id=doc;
 perform tap_private.allocate_stock();
end $$;

create function public.stock_action(op text,payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); target uuid:=(payload->>'id')::uuid; w uuid; doc uuid:=gen_random_uuid();
 kind text:=payload->>'type'; line jsonb; ord public.sales_orders;
begin
 if coalesce(public.preview_role(),'') not in ('admin','manager') then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(500015);
 select id into strict w from public.warehouses where is_active;
 if op='create' then
   if coalesce(kind,'') not in ('receipt','adjustment') or coalesce(jsonb_array_length(payload->'lines'),0) not between 1 and 100 then raise exception 'Kiểm tra phiếu.'; end if;
   insert into public.stock_documents(id,number,warehouse_id,document_type,created_by,notes)
     values(doc,(case when kind='receipt' then 'PN-' else 'DC-' end)||upper(left(doc::text,8)),w,kind,actor,payload->>'notes');
   for line in select value from jsonb_array_elements(payload->'lines') loop
     if (kind='adjustment' and nullif(btrim(line->>'reason'),'') is null) or (kind='receipt' and (line->>'quantity')::integer<=0) then raise exception 'Cần số lượng hợp lệ và lý do khi điều chỉnh.'; end if;
     insert into public.stock_document_items(document_id,product_id,sku,name,unit,quantity,reason)
       select doc,id,sku,name,unit,(line->>'quantity')::integer,line->>'reason' from public.products where id=(line->>'product_id')::uuid;
     if not found then raise exception 'Không tìm thấy sản phẩm.'; end if;
   end loop;
   return doc;
 elsif op='post' then
   perform tap_private.post_stock(target,actor); return target;
 elsif op='cancel' then
   update public.stock_documents set status='cancelled' where id=target and status='draft';
   if not found then raise exception 'Chỉ hủy phiếu nháp.'; end if;
   return target;
 end if;
 select * into strict ord from public.sales_orders where id=target for update;
 if op='complete' and ord.status='shipping' and exists(select from public.stock_documents where sales_order_id=target and status='posted') then
   update public.sales_orders set status='completed',updated_at=clock_timestamp() where id=target;
 elsif op='unprocess' and ord.status='processing' then
   update public.sales_orders set status='confirmed',updated_at=clock_timestamp() where id=target;
 elsif (op='process' and ord.status='confirmed') or (op='issue' and ord.status='processing') then
   if not exists(select from public.sales_order_items where document_id=target and revision=ord.revision) or exists(
     select from public.sales_order_items i left join public.stock_reservations r on r.sales_order_item_id=i.id
     where i.document_id=target and i.revision=ord.revision and (r.status is distinct from 'active' or r.allocated_quantity is distinct from i.quantity))
     then raise exception 'Cần đủ hàng cho toàn bộ đơn.'; end if;
   if op='process' then
     update public.sales_orders set status='processing',updated_at=clock_timestamp() where id=target;
   else
     insert into public.stock_documents(id,number,warehouse_id,document_type,created_by,sales_order_id)
       values(doc,'PX-'||ord.number,w,'issue',actor,target);
     insert into public.stock_document_items(document_id,product_id,sku,name,unit,quantity)
       select doc,product_id,sku,name,unit,-quantity from public.sales_order_items where document_id=target and revision=ord.revision;
     update public.stock_reservations set status='fulfilled',fulfilled_quantity=allocated_quantity,allocated_quantity=0 where sales_order_id=target and status='active';
     perform tap_private.post_stock(doc,actor);
     update public.sales_orders set status='shipping',updated_at=clock_timestamp() where id=target;
   end if;
 else raise exception 'Trạng thái đơn không phù hợp.'; end if;
 return target;
end $$;
revoke all on function tap_private.immutable_movement(),tap_private.allocate_stock(),tap_private.reserve_confirmed(uuid),tap_private.sync_stock(),tap_private.post_stock(uuid,uuid),public.stock_action(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.stock_action(text,jsonb) to authenticated;
-- Caller RLS applies to every financial aggregate. Period = document date.
create function public.business_summary(date_from date,date_to date) returns jsonb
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
revoke all on function public.business_summary(date,date) from public,anon,authenticated,service_role;
grant execute on function public.business_summary(date,date) to authenticated;
-- Demo only. Stable source numbers prevent duplicate movements when re-run.

declare w uuid; actor uuid; doc uuid; n int;
begin
 perform pg_advisory_xact_lock(500015);
 select id into strict w from public.warehouses where code='TAP-01';
 select user_id into strict actor from tap_private.preview_roles where role_name='admin';
 for n in 0..5 loop
   insert into public.stock_documents(number,warehouse_id,document_type,notes,created_by)
   values('DEMO-KHO-0'||n,w,case when n=0 then 'opening_balance' else 'receipt' end,'Dữ liệu kho minh họa TAP',actor)
   on conflict(number) do nothing returning id into doc;
   if not found then continue; end if;
   with items as (
     select p.*,row_number() over(order by p.sku) pos,
       coalesce((select sum(requested_quantity) from public.stock_reservations where product_id=p.id and status='active'),0) demand
     from public.products p where p.is_active and sku like 'DEMO-%'
   ), ranked as (select *,row_number() over(partition by demand>0 order by sku) seq from items)
   insert into public.stock_document_items(document_id,product_id,sku,name,unit,quantity)
   select doc,id,sku,name,unit,case when n>0 then 3+n when demand>0 and seq<=3 then greatest(1,demand/2)
     when demand>0 then demand+case when seq=4 then 0 else 8 end when seq<4 then seq else 5+pos%12 end
   from ranked where n=0 or (demand=0 and seq>=4 and pos%5=n-1);
   perform tap_private.post_stock(doc,actor);
 end loop;
end;
end $inventory$;
