-- One statement so the CLI cannot leave a partially installed directory.
do $migration$
declare rep uuid;
begin
  select id into strict rep from auth.users where encode(sha256(convert_to(id::text,'UTF8')),'hex')='b0e4a8b791bd99d7a2443989250f456360597f8942ac5dcd8210e1a152188800'
    and email_confirmed_at is not null;

  create table public.profiles (
    id uuid primary key references auth.users(id) on delete restrict,
    full_name text not null check (btrim(full_name)<>''),
    email text not null unique,
    phone text,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  create table public.dealer_groups (
    id uuid primary key default gen_random_uuid(),
    code text not null unique check (code ~ '^[A-Z0-9_-]{1,32}$'),
    name text not null check (btrim(name)<>''),
    description text,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  create table public.dealers (
    id uuid primary key default gen_random_uuid(),
    code text not null unique default '' check (code<>''),
    name text not null check (name ~ '[^[:space:]]'),
    dealer_type text not null check (dealer_type in ('company','household_business','individual')),
    dealer_group_id uuid references public.dealer_groups(id) on delete restrict,
    sales_rep_id uuid not null references public.profiles(id) on delete restrict,
    legal_name text, tax_code text, contact_name text, phone text, email text,
    address text not null check (address ~ '[^[:space:]]'),
    province text not null check (province ~ '[^[:space:]]'),
    ward text,
    credit_limit numeric(15,0) check (credit_limit>=0),
    payment_term_days integer check (payment_term_days>=0),
    notes text,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  create index dealers_group_idx on public.dealers(dealer_group_id);
  create index dealers_rep_idx on public.dealers(sales_rep_id);
  create index dealers_province_idx on public.dealers(province);

  create table tap_private.dealer_counter (
    singleton boolean primary key default true check (singleton),
    last_number bigint not null default 0 check (last_number>=0)
  );
  alter table tap_private.dealer_counter enable row level security;
  alter table public.profiles enable row level security;
  alter table public.dealer_groups enable row level security;
  alter table public.dealers enable row level security;
  revoke all on tap_private.dealer_counter, public.profiles, public.dealer_groups, public.dealers
    from public, anon, authenticated;
  grant select on public.profiles, public.dealer_groups, public.dealers to authenticated;
  grant insert(code,name,description,is_active), update(code,name,description,is_active)
    on public.dealer_groups to authenticated;
  grant insert(code,name,dealer_type,dealer_group_id,sales_rep_id,legal_name,tax_code,contact_name,
    phone,email,address,province,ward,credit_limit,payment_term_days,notes,is_active),
    update(name,dealer_type,dealer_group_id,sales_rep_id,legal_name,tax_code,contact_name,
    phone,email,address,province,ward,credit_limit,payment_term_days,notes,is_active)
    on public.dealers to authenticated;
  create policy preview_read on public.profiles for select to authenticated using ((select tap_private.allowed()));
  create policy preview on public.dealer_groups for all to authenticated
    using ((select tap_private.allowed())) with check ((select tap_private.allowed()));
  create policy preview on public.dealers for all to authenticated
    using ((select tap_private.allowed())) with check ((select tap_private.allowed()));

  create trigger touch before update on public.profiles for each row execute function tap_private.touch();
  create trigger touch before update on public.dealer_groups for each row execute function tap_private.touch();
  create trigger touch before update on public.dealers for each row execute function tap_private.touch();
  insert into tap_private.dealer_counter default values;
  insert into public.profiles(id,full_name,email)
    select id,'Nhân viên TAP',email from auth.users where id=rep;

  -- Synthetic demo. Reserved contact values, no real client information.
  insert into public.dealer_groups(code,name,description) values
    ('PP','Nhà phân phối','Phân phối theo khu vực'),
    ('BL','Bán lẻ','Cửa hàng và chuỗi bán lẻ'),
    ('DA','Dự án','Thiết bị cho dự án'),
    ('TH','Tích hợp hệ thống','Tư vấn và lắp đặt'),
    ('CTV','Cộng tác viên','Đối tác bán hàng độc lập')
  on conflict(code) do nothing;
  insert into public.dealers(code,name,dealer_type,dealer_group_id,sales_rep_id,legal_name,
    tax_code,contact_name,phone,email,address,province,ward,credit_limit,payment_term_days,notes,is_active)
  select 'DEMO-DL-'||n, title, kind, g.id, rep,
    case when kind='company' then 'Công ty TNHH '||title end,
    case when kind<>'individual' then '00000000'||n end,
    'Liên hệ mẫu '||n, '00000000'||n,'daily'||n||'@example.invalid',
    (10+i)||' đường Mô Phỏng',city,ward_name,
    (array[0,20000000,50000000,150000000,300000000])[1+i%5],
    (array[0,7,15,30])[1+i%4], 'Dữ liệu minh họa TAP', i%9<>0
  from (
    select i,lpad(i::text,2,'0') n,
      (array['company','household_business','individual'])[1+(i-1)%3] kind,
      (array['Công nghệ ','Tin học ','Đối tác '])[1+(i-1)%3] ||
      (array['Lam Vân','Mây Ngọc','Sao Trúc','Ngân Phong','Hải Mộc','Bình Quang'])[1+((i-1)/3)%6] ||
      (case when i<=18 then ' Việt' else ' Xanh' end) title,
      (array['TP. Hồ Chí Minh','Hà Nội','Đà Nẵng','Cần Thơ','Hải Phòng','Huế','Khánh Hòa','Đồng Nai'])[1+(i-1)%8] city,
      (array['Sài Gòn','Hoàn Kiếm','Hải Châu','Ninh Kiều','Lê Chân','Phú Xuân','Nha Trang','Biên Hòa'])[1+(i-1)%8] ward_name
    from generate_series(1,36) i
  ) d join public.dealer_groups g on g.code=(array['PP','BL','DA','TH','CTV'])[1+(i-1)%5]
  on conflict(code) do nothing;

  create function tap_private.assign_dealer_code() returns trigger
  language plpgsql security definer set search_path='' as $fn$
  declare seq bigint;
  begin
    if not tap_private.allowed() then raise insufficient_privilege; end if;
    -- Serialize manual and automatic allocation. Rollback releases the number.
    perform 1 from tap_private.dealer_counter where singleton for update;
    new.code:=regexp_replace(coalesce(new.code,''),'^[[:space:]]+|[[:space:]]+$','','g');
    if new.code<>'' then return new; end if;
    loop
      update tap_private.dealer_counter set last_number=last_number+1
        where singleton returning last_number into strict seq;
      new.code:='DL-'||lpad(seq::text,greatest(5,length(seq::text)),'0');
      exit when not exists(select from public.dealers where code=new.code);
    end loop;
    return new;
  end
  $fn$;
  revoke all on function tap_private.assign_dealer_code() from public,anon,authenticated;
  create trigger assign_dealer_code before insert on public.dealers
    for each row execute function tap_private.assign_dealer_code();

  create function tap_private.check_sales_rep() returns trigger
  language plpgsql set search_path='' as $fn$
  begin
    if tg_op='INSERT' or new.sales_rep_id is distinct from old.sales_rep_id then
      if not exists(select from public.profiles where id=new.sales_rep_id and is_active) then
        raise exception 'inactive_sales_rep';
      end if;
    end if;
    return new;
  end
  $fn$;
  revoke all on function tap_private.check_sales_rep() from public,anon,authenticated;
  create trigger check_sales_rep before insert or update of sales_rep_id on public.dealers
    for each row execute function tap_private.check_sales_rep();
end
$migration$;
