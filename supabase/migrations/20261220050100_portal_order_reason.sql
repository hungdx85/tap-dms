-- Require a dealer-facing reason even if a caller attempts the internal cancellation path.
do $install$
begin
alter table public.sales_orders add constraint online_reason check(
 order_source<>'portal' or status not in ('cancelled','rejected') or nullif(btrim(rejection_reason),'') is not null);
create or replace function public.review_online_order(op text,payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare doc public.sales_orders; actor text:=public.preview_identity()->>'role';
 reason text:=nullif(btrim(payload->>'reason'),'');
begin
 if actor is null then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(500015);
 select * into doc from public.sales_orders where id=(payload->>'id')::uuid and order_source='portal' and status=case when op='cancel' then 'confirmed' else 'pending_sales' end for update;
 if not found or (actor not in ('admin','manager') and doc.sales_rep_id<>auth.uid()) then raise insufficient_privilege; end if;
 if op in ('reject','cancel') then
   if reason is null or length(reason)>500 then raise exception 'Cần lý do (1–500 ký tự).'; end if;
   update public.sales_orders set status=case when op='cancel' then 'cancelled' else 'rejected' end,rejection_reason=reason,updated_at=now() where id=doc.id;
 elsif op='confirm' then
   if exists(select from public.sales_order_items i join public.products p on i.product_id=p.id
      where i.document_id=doc.id and (not p.portal_visible or i.unit_price<>i.system_price or i.unit_price is distinct from
       (tap_private.resolve_price(doc.dealer_id,i.product_id,i.quantity,(statement_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date)->>'system_price')::numeric))
     then raise exception 'Giá hoặc sản phẩm đã thay đổi. Từ chối và yêu cầu đại lý đặt lại.'; end if;
   update public.sales_orders set status='confirmed',confirmed_at=now(),updated_at=now() where id=doc.id;
 else raise insufficient_privilege; end if;
 return doc.id;
end $$;

end $install$;
