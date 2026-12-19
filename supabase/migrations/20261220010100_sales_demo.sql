-- Synthetic VND amounts, VAT rates for demonstration only. No outbound delivery.
do $seed$
declare
  rep uuid;
  buyer uuid;
  article uuid;
  tier jsonb;
  body jsonb;
  n integer;
  doc_id uuid;
  as_quote boolean;
  today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
  saved_claims text:=current_setting('request.jwt.claims',true);
begin
  select user_id into strict rep from tap_private.preview_roles where role_name='sales';
  if exists(select from public.price_lists where code='DEMO-SI') then return; end if;
  insert into public.price_lists(code,name,scope_type,dealer_group_id,dealer_id,valid_from,notes,created_by)
  select code,title,scope,case when scope='dealer_group' then d.dealer_group_id end,
    case when scope='dealer' then d.id end,today-30,'Dữ liệu minh họa TAP',rep
  from (values ('DEMO-SI','Giá sỉ toàn quốc','standard'),('DEMO-PP','Ưu đãi phân phối','dealer_group'),
    ('DEMO-RIENG','Giá riêng Bến Nghé','dealer')) v(code,title,scope)
  cross join (select id,dealer_group_id from public.dealers where code='DEMO-DL-01') d;

  insert into public.price_list_items(price_list_id,product_id,min_quantity,unit_price)
  select l.id,p.id,t.qty,round((case c.code when 'LAP' then 12500000 when 'PC' then 9100000
    when 'PRN' then 3200000 when 'MON' then 3400000 when 'SSD' then 1280000
    when 'RAM' then 850000 when 'KEY' then 310000 else 195000 end + right(p.sku,2)::int*5000)
    * case l.scope_type when 'dealer' then 0.91 when 'dealer_group' then 0.95 else 1 end
    * case t.qty when 10 then 0.92 when 5 then 0.97 else 1 end)
  from public.products p join public.categories c on c.id=p.category_id
    cross join public.price_lists l cross join (values(1),(5),(10)) t(qty)
  where p.is_active and p.sku like 'DEMO-%' and
    (l.code='DEMO-SI' or (l.code='DEMO-PP' and right(p.sku,2)::int<=12)
      or (l.code='DEMO-RIENG' and right(p.sku,2)::int<=4))
    and (t.qty=1 or right(p.sku,2)::int<=6);

  -- Use the existing sales identity for this transaction only. Never seed reviews.
  perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',rep)::text,true);
  for n in 1..23 loop
    as_quote:=n<=8;
    select id into strict buyer from public.dealers where is_active and code like 'DEMO-DL-%' order by code offset ((n-1)%18) limit 1;
    select id into strict article from public.products where is_active and sku like 'DEMO-%' order by sku offset (n-1) limit 1;
    tier:=tap_private.resolve_price(buyer,article,n,today);
    body:=jsonb_build_object('kind',case when as_quote then 'QT' else 'SO' end,'dealer_id',buyer,
      'expires_on',today+14,'payment_term_days',(n%4)*7,'payment_method',(array['bank_transfer','cash','credit','cod'])[1+n%4],
      'notes','Dữ liệu minh họa TAP · '||n,
      'lines',jsonb_build_array(jsonb_build_object('product_id',article,'quantity',n,'expected',tier,
        'vat_rate',case when n%2=0 then 8 else 10 end,
        'unit_price',(tier->>'system_price')::numeric-case when n in (2,10,11) then 10000 else 0 end,
        'reason','Ưu đãi thử nghiệm theo số lượng')));
    doc_id:=(public.sales_action('save',body)#>>'{}')::uuid;
    body:=jsonb_build_object('kind',body->>'kind','id',doc_id,'revision',1);
    if n between 3 and 7 then perform public.sales_action('send',body); end if;
    if n in (3,4,5) then perform public.sales_action('accept',body); end if;
    if n=6 then perform public.sales_action('reject',body); end if;
    if n in (8,23) then perform public.sales_action('cancel',body); end if;
    if n between 12 and 19 then perform public.sales_action('confirm',body); end if;
  end loop;
  perform set_config('request.jwt.claims',coalesce(saved_claims,''),true);
end
$seed$;
