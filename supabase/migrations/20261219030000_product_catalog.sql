-- Atomic on fresh installs and on the verified CLI interruption after the demo seed.
do $catalog$
begin
if to_regnamespace('tap_private') is null then
-- Development only. Pin this deployment to the SHA-256 of TAP_PREVIEW_USER_ID.
create schema tap_private;
revoke all on schema tap_private from public, anon, authenticated;
grant usage on schema tap_private to authenticated;

create function tap_private.allowed() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.role() = 'authenticated' and
    encode(sha256(convert_to(auth.uid()::text, 'UTF8')), 'hex') =
    'b0e4a8b791bd99d7a2443989250f456360597f8942ac5dcd8210e1a152188800', false)
$$;
revoke all on function tap_private.allowed() from public, anon, authenticated;
grant execute on function tap_private.allowed() to authenticated;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id),
  code text not null unique check (code ~ '^[A-Z0-9]{1,24}$'),
  name text not null check (btrim(name) <> ''),
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_parent_idx on public.categories(parent_id);

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{1,24}$'),
  name text not null check (btrim(name) <> ''),
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique check (btrim(sku) <> ''),
  name text not null check (btrim(name) <> ''),
  category_id uuid not null references public.categories(id),
  brand_id uuid not null references public.brands(id),
  model text not null default '',
  part_number text not null default '',
  barcode text not null default '',
  unit text not null check (btrim(unit) <> ''),
  origin text not null default '',
  warranty_months integer not null default 0 check (warranty_months >= 0),
  description text not null default '',
  specifications jsonb not null default '{}' check (jsonb_typeof(specifications) = 'object'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products(category_id);
create index products_brand_idx on public.products(brand_id);
create index products_recent_idx on public.products(created_at desc, id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  object_path text not null unique check (
    split_part(object_path,'/',1) = product_id::text and
    object_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](webp|png|jpg)$'),
  position integer not null check (position >= 0),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, position)
);
create unique index product_image_cover on public.product_images(product_id) where is_primary;

create table public.sku_counters (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id),
  brand_id uuid not null references public.brands(id),
  last_number bigint not null check (last_number > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category_id, brand_id)
);

alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.sku_counters enable row level security;
revoke all on public.categories, public.brands, public.products, public.product_images,
  public.sku_counters from public, anon, authenticated;
-- Counter has no client grants or policies. Only the insert trigger writes it.
grant select, insert on public.categories, public.brands, public.products to authenticated;
grant update(parent_id, code, name, description, is_active) on public.categories to authenticated;
grant update(code, name, description, is_active) on public.brands to authenticated;
grant update(name, category_id, brand_id, model, part_number, barcode, unit, origin,
  warranty_months, description, specifications, is_active) on public.products to authenticated;
grant select, insert, delete on public.product_images to authenticated;
create policy preview on public.categories for all to authenticated
  using ((select tap_private.allowed())) with check ((select tap_private.allowed()));
create policy preview on public.brands for all to authenticated
  using ((select tap_private.allowed())) with check ((select tap_private.allowed()));
create policy preview on public.products for all to authenticated
  using ((select tap_private.allowed())) with check ((select tap_private.allowed()));
create policy preview on public.product_images for all to authenticated
  using ((select tap_private.allowed())) with check ((select tap_private.allowed()));

create function tap_private.touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end
$$;
revoke all on function tap_private.touch() from public, anon, authenticated;
create trigger touch before update on public.categories for each row execute function tap_private.touch();
create trigger touch before update on public.brands for each row execute function tap_private.touch();
create trigger touch before update on public.products for each row execute function tap_private.touch();
create trigger touch before update on public.product_images for each row execute function tap_private.touch();
create trigger touch before update on public.sku_counters for each row execute function tap_private.touch();

create function tap_private.check_tree() returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(390013);
  if exists (
    with recursive ancestors(id) as (
      select new.parent_id union
      select c.parent_id from public.categories c join ancestors a on a.id=c.id
    ) select 1 from ancestors where id=new.id
  ) then raise exception 'category_cycle' using errcode='23514'; end if;
  return new;
end
$$;
revoke all on function tap_private.check_tree() from public, anon, authenticated;
create trigger check_tree before insert or update of parent_id on public.categories
  for each row execute function tap_private.check_tree();

-- Synthetic Development demo only. Idempotent inserts never overwrite operator edits.
insert into public.categories(code,name) values
 ('IT','Thiết bị tin học'), ('OFF','Thiết bị văn phòng'), ('COM','Linh kiện'), ('ACC','Phụ kiện')
on conflict (code) do nothing;
insert into public.categories(code,name,parent_id)
select child.code,child.name,parent.id from (values
 ('LAP','Laptop','IT'),('PC','Máy tính để bàn','IT'),('MON','Màn hình','IT'),
 ('PRN','Máy in','OFF'),('SSD','Ổ cứng SSD','COM'),('RAM','Bộ nhớ RAM','COM'),
 ('MOU','Chuột máy tính','ACC'),('KEY','Bàn phím','ACC')
) child(code,name,parent) join public.categories parent on parent.code=child.parent
on conflict (code) do nothing;
insert into public.brands(code,name) values
 ('DELL','Dell'), ('HP','HP'), ('ASUS','ASUS'), ('LEN','Lenovo'), ('CANON','Canon'),
 ('BRO','Brother'), ('KING','Kingston'), ('LOGI','Logitech'), ('LG','LG'), ('SAM','Samsung')
on conflict(code) do nothing;

insert into public.products(sku, name, category_id, brand_id, model, part_number, unit,
  origin, warranty_months, description, specifications, is_active)
select 'DEMO-'||d.cat||'-'||d.brand||'-'||d.n, c.name||' '||b.name||' '||d.model,
  c.id,b.id,d.model,'TAP-DEMO-'||d.n,'Chiếc',d.origin,d.warranty,
  d.description,jsonb_build_object(d.attr,d.spec,'Dòng sản phẩm',c.name),d.n not in ('08','24')
from (values
  ('01','LAP','DELL','Inspiron 15 3530','Trung Quốc',24,'Laptop mỏng nhẹ dành cho nhân viên văn phòng, phù hợp họp trực tuyến.','Cấu hình','Core i5 · 16 GB · 512 GB'),
  ('02','LAP','HP','ProBook 440 G10','Trung Quốc',24,'Laptop mỏng nhẹ dành cho nhân viên văn phòng, phù hợp họp trực tuyến.','Cấu hình','Core i7 · 16 GB · 1 TB'),
  ('03','LAP','ASUS','Vivobook 14 X1404','Việt Nam',24,'Laptop mỏng nhẹ dành cho nhân viên văn phòng, phù hợp họp trực tuyến.','Cấu hình','Core i3 · 8 GB · 512 GB'),
  ('04','LAP','LEN','ThinkPad E14 Gen 5','Trung Quốc',24,'Laptop mỏng nhẹ dành cho nhân viên văn phòng, phù hợp họp trực tuyến.','Cấu hình','Ryzen 5 · 16 GB · 512 GB'),
  ('05','PC','DELL','OptiPlex 7010','Trung Quốc',36,'Máy tính đồng bộ nhỏ gọn cho bàn làm việc và phòng máy.','Cấu hình','i5-13500 · 16 GB'),
  ('06','PC','HP','Pro Tower 280 G9','Trung Quốc',36,'Máy tính đồng bộ nhỏ gọn cho bàn làm việc và phòng máy.','Cấu hình','i3-13100 · 8 GB'),
  ('07','PC','LEN','ThinkCentre Neo 50s','Việt Nam',36,'Máy tính đồng bộ nhỏ gọn cho bàn làm việc và phòng máy.','Cấu hình','i5-12400 · 16 GB'),
  ('08','PC','ASUS','ExpertCenter D5','Trung Quốc',36,'Máy tính đồng bộ nhỏ gọn cho bàn làm việc và phòng máy.','Cấu hình','i5-13400 · 16 GB'),
  ('09','MON','LG','24MR400','Trung Quốc',36,'Màn hình viền mỏng, hỗ trợ kết nối HDMI cho góc làm việc.','Tấm nền','23,8 inch · IPS · FHD'),
  ('10','MON','DELL','P2422H','Trung Quốc',36,'Màn hình viền mỏng, hỗ trợ kết nối HDMI cho góc làm việc.','Tấm nền','24 inch · IPS · FHD'),
  ('11','MON','SAM','ViewFinity S6','Việt Nam',36,'Màn hình viền mỏng, hỗ trợ kết nối HDMI cho góc làm việc.','Tấm nền','27 inch · QHD'),
  ('12','MON','LG','UltraGear 27GN800','Trung Quốc',36,'Màn hình viền mỏng, hỗ trợ kết nối HDMI cho góc làm việc.','Tấm nền','27 inch · IPS · 144 Hz'),
  ('13','PRN','CANON','LBP 2900','Trung Quốc',12,'Máy in laser đơn sắc, phù hợp in chứng từ văn phòng.','Tốc độ','12 trang/phút'),
  ('14','PRN','BRO','HL-L2321D','Trung Quốc',12,'Máy in laser đơn sắc, phù hợp in chứng từ văn phòng.','Tốc độ','30 trang/phút'),
  ('15','PRN','HP','LaserJet 107a','Việt Nam',12,'Máy in laser đơn sắc, phù hợp in chứng từ văn phòng.','Tốc độ','20 trang/phút'),
  ('16','PRN','CANON','LBP 226dw','Trung Quốc',12,'Máy in laser đơn sắc, phù hợp in chứng từ văn phòng.','Tốc độ','38 trang/phút'),
  ('17','SSD','KING','NV2 500G','Trung Quốc',36,'Ổ cứng thể rắn giúp tăng tốc khởi động và truy xuất ứng dụng.','Dung lượng','500 GB · NVMe'),
  ('18','SSD','SAM','980 Pro 1TB','Trung Quốc',36,'Ổ cứng thể rắn giúp tăng tốc khởi động và truy xuất ứng dụng.','Dung lượng','1 TB · NVMe'),
  ('19','SSD','KING','A400 480G','Việt Nam',36,'Ổ cứng thể rắn giúp tăng tốc khởi động và truy xuất ứng dụng.','Dung lượng','480 GB · SATA'),
  ('20','SSD','SAM','870 EVO 1TB','Trung Quốc',36,'Ổ cứng thể rắn giúp tăng tốc khởi động và truy xuất ứng dụng.','Dung lượng','1 TB · SATA'),
  ('21','RAM','KING','Fury Beast','Trung Quốc',36,'Bộ nhớ nâng cấp cho máy tính, hỗ trợ xử lý nhiều ứng dụng.','Bộ nhớ','16 GB DDR4'),
  ('22','RAM','SAM','M378A','Trung Quốc',36,'Bộ nhớ nâng cấp cho máy tính, hỗ trợ xử lý nhiều ứng dụng.','Bộ nhớ','8 GB DDR4'),
  ('23','RAM','KING','ValueRAM','Việt Nam',36,'Bộ nhớ nâng cấp cho máy tính, hỗ trợ xử lý nhiều ứng dụng.','Bộ nhớ','8 GB DDR4'),
  ('24','RAM','SAM','M425R','Trung Quốc',36,'Bộ nhớ nâng cấp cho máy tính, hỗ trợ xử lý nhiều ứng dụng.','Bộ nhớ','16 GB DDR5'),
  ('25','MOU','LOGI','M185','Trung Quốc',12,'Chuột quang thiết kế gọn, phù hợp sử dụng hằng ngày.','Kết nối','USB 2,4 GHz'),
  ('26','MOU','DELL','MS116','Trung Quốc',12,'Chuột quang thiết kế gọn, phù hợp sử dụng hằng ngày.','Kết nối','USB có dây'),
  ('27','MOU','HP','150','Việt Nam',12,'Chuột quang thiết kế gọn, phù hợp sử dụng hằng ngày.','Kết nối','USB có dây'),
  ('28','MOU','LOGI','Pebble M350','Trung Quốc',12,'Chuột quang thiết kế gọn, phù hợp sử dụng hằng ngày.','Kết nối','Bluetooth'),
  ('29','KEY','LOGI','K120','Trung Quốc',12,'Bàn phím cho không gian làm việc, hành trình phím êm.','Kết nối','USB'),
  ('30','KEY','DELL','KB216','Trung Quốc',12,'Bàn phím cho không gian làm việc, hành trình phím êm.','Kết nối','USB'),
  ('31','KEY','LOGI','K380','Việt Nam',12,'Bàn phím cho không gian làm việc, hành trình phím êm.','Kết nối','Bluetooth'),
  ('32','KEY','HP','320K','Trung Quốc',12,'Bàn phím cho không gian làm việc, hành trình phím êm.','Kết nối','USB')
) d(n,cat,brand,model,origin,warranty,description,attr,spec)
join public.categories c on c.code=d.cat join public.brands b on b.code=d.brand
on conflict(sku) do nothing;


elsif not (
  to_regprocedure('tap_private.allowed()') is not null
  and position('b0e4a8b791bd99d7a2443989250f456360597f8942ac5dcd8210e1a152188800' in pg_get_functiondef(to_regprocedure('tap_private.allowed()'))) > 0
  and (select count(*) from pg_class where relnamespace='public'::regnamespace and relrowsecurity
    and relname in ('categories','brands','products','product_images','sku_counters'))=5
  and (select count(*) from pg_policies where schemaname='public' and policyname='preview')=4
  and (select count(*) from public.products where sku like 'DEMO-%')=32
  and (select count(*) from public.products)=32
  and not exists (select 1 from public.sku_counters)
  and not exists (select 1 from public.product_images)
) then
  raise exception 'Unexpected catalog state';
end if;
-- Serialize inserts including imports so manual and generated codes cannot race.
create function tap_private.assign_sku() returns trigger
language plpgsql security definer set search_path = '' as $$
declare prefix text; seq bigint;
begin
  if not tap_private.allowed() then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(390014);
  new.sku := regexp_replace(new.sku, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  if new.sku <> '' then return new; end if;
  select c.code || '-' || b.code || '-' into strict prefix
    from public.categories c, public.brands b
    where c.id=new.category_id and b.id=new.brand_id;
  loop
    insert into public.sku_counters as counter(category_id,brand_id,last_number)
      values(new.category_id,new.brand_id,1)
      on conflict(category_id,brand_id) do update set last_number=counter.last_number+1
      returning last_number into seq;
    new.sku := prefix || lpad(seq::text, greatest(5,length(seq::text)), '0');
    exit when not exists(select 1 from public.products where sku=new.sku);
  end loop;
  return new;
end
$$;
revoke all on function tap_private.assign_sku() from public, anon, authenticated;
create trigger assign_sku before insert on public.products
  for each row execute function tap_private.assign_sku();

-- Replace the ordered gallery in one transaction, preserving a single cover.
create function public.save_product_gallery(item uuid, paths text[], cover text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not tap_private.allowed() then raise insufficient_privilege; end if;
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
revoke all on function public.save_product_gallery(uuid,text[],text) from public, anon, authenticated;
grant execute on function public.save_product_gallery(uuid,text[],text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy product_images_select on storage.objects for select to authenticated
  using (bucket_id='product-images' and (select tap_private.allowed())
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](webp|png|jpg)$');
create policy product_images_insert on storage.objects for insert to authenticated
  with check (bucket_id='product-images' and (select tap_private.allowed())
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](webp|png|jpg)$');
create policy product_images_delete on storage.objects for delete to authenticated
  using (bucket_id='product-images' and (select tap_private.allowed())
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](webp|png|jpg)$');
end
$catalog$;
