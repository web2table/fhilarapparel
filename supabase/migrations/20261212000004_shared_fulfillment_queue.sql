-- Shared fulfillment queue: all fulfillment-role staff can read eligible orders/items.
-- Existing assignment records remain for audit/legacy compatibility but no longer gate queue visibility.
drop policy if exists orders_fulfillment_shared_read on public.orders;
create policy orders_fulfillment_shared_read on public.orders
 for select to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role') = 'fulfillment');

drop policy if exists order_items_fulfillment_shared_read on public.order_items;
create policy order_items_fulfillment_shared_read on public.order_items
 for select to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role') = 'fulfillment');

create or replace function public.fulfillment_update_order_status(p_order_id uuid, p_status text)
returns void language plpgsql security definer set search_path = ''
as $$
declare current_status text;
begin
 if (auth.jwt()->'app_metadata'->>'role') <> 'fulfillment' then
   raise exception 'fulfillment role required';
 end if;
 if p_status not in ('processing','shipped','delivered') then
   raise exception 'unsupported fulfillment status';
 end if;
 select status into current_status from public.orders where id=p_order_id for update;
 if current_status is null then raise exception 'order not found'; end if;
 if current_status in ('cancelled','refunded') then raise exception 'closed order cannot be fulfilled'; end if;
 if not ((current_status in ('pending','confirmed') and p_status='processing') or
         (current_status='processing' and p_status='shipped') or
         (current_status='shipped' and p_status='delivered')) then
   raise exception 'invalid status transition: % to %',current_status,p_status;
 end if;
 update public.orders set status=p_status,updated_at=now() where id=p_order_id;
end; $$;
revoke all on function public.fulfillment_update_order_status(uuid,text) from public, anon;
grant execute on function public.fulfillment_update_order_status(uuid,text) to authenticated;
