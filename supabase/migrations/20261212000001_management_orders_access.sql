-- Allow trusted management workspace accounts to inspect orders and update fulfillment status.
-- Payment state remains owned by verified payment/webhook processing.
create policy orders_management_read on public.orders
 for select to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role')='management');
create policy orders_management_update on public.orders
 for update to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role')='management')
 with check ((select auth.jwt()->'app_metadata'->>'role')='management');
create policy order_items_management_read on public.order_items
 for select to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role')='management');
grant update on public.orders to authenticated;
