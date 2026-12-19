-- PF-FAST-004-R1. Only the original, unedited seed cohort is eligible.
-- The owner approved removal of the 16 codes listed below on Development.
do $reconcile$
declare
  obsolete constant text[] := array['DEMO-DL-07','DEMO-DL-08','DEMO-DL-15','DEMO-DL-16','DEMO-DL-20','DEMO-DL-22','DEMO-DL-23','DEMO-DL-24','DEMO-DL-27','DEMO-DL-28','DEMO-DL-29','DEMO-DL-30','DEMO-DL-31','DEMO-DL-32','DEMO-DL-35','DEMO-DL-36'];
  seed_ids uuid[];
  affected integer;
begin
  lock table public.dealers in share row exclusive mode;
  lock table public.dealer_groups, public.profiles in share mode;
  if exists(select from pg_constraint where confrelid='public.dealers'::regclass)
     or exists(select from information_schema.columns where column_name like '%dealer_id%') then
    raise exception 'Dealer references require manual review';
  end if;

  -- Compare every original business field, creation cohort and touch timestamp.
  with original(code,name,dealer_type,dealer_group_id,sales_rep_id,legal_name,tax_code,contact_name,phone,email,address,province,ward,credit_limit,payment_term_days,notes,is_active) as (
  select 'DEMO-DL-'||n, title, kind, g.id, (select id from auth.users where encode(sha256(convert_to(id::text,'UTF8')),'hex')='b0e4a8b791bd99d7a2443989250f456360597f8942ac5dcd8210e1a152188800'),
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

), matched as (select d.id,d.code,d.created_at,d.updated_at,d.province, (to_jsonb(d)-'id'-'created_at'-'updated_at'=to_jsonb(o) and d.created_at=d.updated_at and d.created_at=(select created_at from public.profiles where id=d.sales_rep_id)) pristine from public.dealers d join original o using(code))
  select array_agg(id) into seed_ids from matched where pristine;
  if cardinality(seed_ids) is distinct from 36 then
    raise exception 'Original seed has changed. No dealers reconciled';
  end if;

  -- Fictional businesses, contact names and demo units on real streets.
  -- Non-routable subscriber prefixes and reserved email domain.
  update public.dealers as d set name=v.name, legal_name=v.legal_name,
    contact_name=v.contact_name, phone=v.phone, email=v.email,
    address=v.address, ward=v.ward, notes='Dữ liệu minh họa TAP · Không liên hệ'
  from (values
    ('DEMO-DL-01','Công nghệ Bến Nghé · TP. Hồ Chí Minh','Công ty TNHH Công nghệ Bến Nghé TP. Hồ Chí Minh','Trần Quốc Nam','(028) 0000 0001','nam.quoc.tran.hcm@example.invalid','Gian mẫu 01, Đồng Khởi','TP. Hồ Chí Minh','Phường Sài Gòn'),
    ('DEMO-DL-09','Lê Minh Quân · TP. Hồ Chí Minh','Lê Minh Quân','Lê Minh Quân','(028) 0000 0009','quan.minh.le.hcm@example.invalid','Gian mẫu 09, Nguyễn Huệ','TP. Hồ Chí Minh','Phường Sài Gòn'),
    ('DEMO-DL-17','Tin học Đông Thành · TP. Hồ Chí Minh','Hộ kinh doanh Tin học Đông Thành TP. Hồ Chí Minh','Đặng Bảo Trâm','(028) 0000 0017','tram.bao.dang.hcm@example.invalid','Gian mẫu 17, Đồng Khởi','TP. Hồ Chí Minh','Phường Sài Gòn'),
    ('DEMO-DL-25','Giải pháp Nam Việt · TP. Hồ Chí Minh','Công ty TNHH Giải pháp Nam Việt TP. Hồ Chí Minh','Huỳnh Nhật Huy','(028) 0000 0025','huy.nhat.huynh.hcm@example.invalid','Gian mẫu 25, Nguyễn Huệ','TP. Hồ Chí Minh','Phường Sài Gòn'),
    ('DEMO-DL-33','Nguyễn Gia Khang · TP. Hồ Chí Minh','Nguyễn Gia Khang','Nguyễn Gia Khang','(028) 0000 0033','khang.gia.nguyen.hcm@example.invalid','Gian mẫu 33, Đồng Khởi','TP. Hồ Chí Minh','Phường Sài Gòn'),
    ('DEMO-DL-02','Máy tính Tràng An · Hà Nội','Hộ kinh doanh Máy tính Tràng An Hà Nội','Nguyễn Hải Yến','(024) 0000 0002','yen.hai.nguyen.hn@example.invalid','Gian mẫu 02, Tràng Tiền','Hà Nội','Phường Hoàn Kiếm'),
    ('DEMO-DL-10','Công nghệ Kinh Kỳ · Hà Nội','Công ty TNHH Công nghệ Kinh Kỳ Hà Nội','Vũ Quang Phúc','(024) 0000 0010','phuc.quang.vu.hn@example.invalid','Gian mẫu 10, Phố Huế','Hà Nội','Phường Hai Bà Trưng'),
    ('DEMO-DL-18','Phạm Anh Tú · Hà Nội','Phạm Anh Tú','Phạm Anh Tú','(024) 0000 0018','tu.anh.pham.hn@example.invalid','Gian mẫu 18, Thái Phiên','Hà Nội','Phường Hai Bà Trưng'),
    ('DEMO-DL-26','Tin học Hồ Gươm · Hà Nội','Hộ kinh doanh Tin học Hồ Gươm Hà Nội','Đỗ Thu Trang','(024) 0000 0026','trang.thu.do.hn@example.invalid','Gian mẫu 26, Tràng Tiền','Hà Nội','Phường Hoàn Kiếm'),
    ('DEMO-DL-34','Thiết bị Bách Việt · Hà Nội','Công ty TNHH Thiết bị Bách Việt Hà Nội','Trịnh Đức Hòa','(024) 0000 0034','hoa.duc.trinh.hn@example.invalid','Gian mẫu 34, Phố Huế','Hà Nội','Phường Hai Bà Trưng'),
    ('DEMO-DL-05','Tin học Hoa Phượng · Hải Phòng','Hộ kinh doanh Tin học Hoa Phượng Hải Phòng','Phan Minh Hải','(0225) 000 0005','hai.minh.phan.hp@example.invalid','Gian mẫu 05, Trần Phú','Hải Phòng','Phường Gia Viên'),
    ('DEMO-DL-13','Giải pháp Đất Cảng · Hải Phòng','Công ty TNHH Giải pháp Đất Cảng Hải Phòng','Trần Ngọc Linh','(0225) 000 0013','linh.ngoc.tran.hp@example.invalid','Gian mẫu 13, Lạch Tray','Hải Phòng','Phường Gia Viên'),
    ('DEMO-DL-21','Bùi Hải Đăng · Hải Phòng','Bùi Hải Đăng','Bùi Hải Đăng','(0225) 000 0021','dang.hai.bui.hp@example.invalid','Gian mẫu 21, Trần Phú','Hải Phòng','Phường Gia Viên'),
    ('DEMO-DL-03','Lê Thanh Khê · Đà Nẵng','Lê Thanh Khê','Lê Thanh Khê','(0236) 000 0003','khe.thanh.le.dn@example.invalid','Gian mẫu 03, Bạch Đằng','Đà Nẵng','Phường Hải Châu'),
    ('DEMO-DL-11','Máy tính Sông Hàn · Đà Nẵng','Hộ kinh doanh Máy tính Sông Hàn Đà Nẵng','Hoàng Kim Chi','(0236) 000 0011','chi.kim.hoang.dn@example.invalid','Gian mẫu 11, Hùng Vương','Đà Nẵng','Phường Hải Châu'),
    ('DEMO-DL-19','Công nghệ Sơn Trà · Đà Nẵng','Công ty TNHH Công nghệ Sơn Trà Đà Nẵng','Hồ Nhật Minh','(0236) 000 0019','minh.nhat.ho.dn@example.invalid','Gian mẫu 19, Bạch Đằng','Đà Nẵng','Phường Hải Châu'),
    ('DEMO-DL-04','Thiết bị Tây Đô · Cần Thơ','Công ty TNHH Thiết bị Tây Đô Cần Thơ','Nguyễn Thảo Vy','(0292) 000 0004','vy.thao.nguyen.ct@example.invalid','Gian mẫu 04, Đại lộ Hòa Bình','Cần Thơ','Phường Ninh Kiều'),
    ('DEMO-DL-12','Võ Thiện Tâm · Cần Thơ','Võ Thiện Tâm','Võ Thiện Tâm','(0292) 000 0012','tam.thien.vo.ct@example.invalid','Gian mẫu 12, Hai Bà Trưng','Cần Thơ','Phường Ninh Kiều'),
    ('DEMO-DL-06','Tôn Nữ Hoài An · Huế','Tôn Nữ Hoài An','Tôn Nữ Hoài An','(0234) 000 0006','an.hoai.nu.ton.hue@example.invalid','Gian mẫu 06, Hùng Vương','Huế','Phường Thuận Hóa'),
    ('DEMO-DL-14','Tin học Hương Giang · Huế','Hộ kinh doanh Tin học Hương Giang Huế','Đặng Bảo Sơn','(0234) 000 0014','son.bao.dang.hue@example.invalid','Gian mẫu 14, Lê Lợi','Huế','Phường Thuận Hóa')
  ) as v(code,name,legal_name,contact_name,phone,email,address,province,ward)
  where d.id=any(seed_ids) and d.code=v.code and d.province=v.province
    and d.code<>all(obsolete);
  get diagnostics affected = row_count;
  if affected<>20 then raise exception 'Unexpected demo update count'; end if;

  delete from public.dealers where id=any(seed_ids) and code=any(obsolete);
  get diagnostics affected = row_count;
  if affected<>16 then raise exception 'Unexpected obsolete count'; end if;
  if (select count(distinct dealer_group_id) from public.dealers where id=any(seed_ids))<>5
    or (select count(distinct dealer_type) from public.dealers where id=any(seed_ids))<>3 then
    raise exception 'Missing dealer types or groups';
  end if;
end
$reconcile$;
