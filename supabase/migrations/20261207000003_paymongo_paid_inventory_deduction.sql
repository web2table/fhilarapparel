create table if not exists public.payment_webhook_events (
  provider text not null,
  event_id text not null,
  order_id uuid references public.orders(id) on delete set null,
  received_at timestamptz not null default now(),
  primary key(provider,event_id)
);
alter table public.payment_webhook_events enable row level security;
revoke all on public.payment_webhook_events from anon, authenticated;
grant all on public.payment_webhook_events to service_role;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='product_variants') then
    alter publication supabase_realtime add table public.product_variants;
  end if;
end $$;
drop function if exists public.confirm_paymongo_order_paid(uuid,text,text);
drop function if exists public.confirm_paymongo_order_paid(uuid,text,text,bigint,text);
create or replace function public.confirm_paymongo_order_paid(
  p_order_id uuid, p_provider_reference text, p_event_id text, p_amount_minor bigint, p_currency text
) returns text language plpgsql security definer set search_path=''
as $$
declare v_order public.orders%rowtype; v_item record; v_expected_minor bigint;
begin
  if p_order_id is null or nullif(trim(p_provider_reference),'') is null or nullif(trim(p_event_id),'') is null or p_amount_minor is null or p_amount_minor<0 then
    raise exception 'Invalid or missing payment confirmation fields';
  end if;
  if exists(select 1 from public.payment_webhook_events e where e.provider='paymongo' and e.event_id=p_event_id) then return 'duplicate_event'; end if;
  select * into v_order from public.orders where id=p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if upper(coalesce(p_currency,''))<>upper(v_order.currency) then raise exception 'Payment currency mismatch'; end if;
  if v_order.payment_status='paid' then
    insert into public.payment_webhook_events(provider,event_id,order_id) values('paymongo',p_event_id,p_order_id) on conflict do nothing;
    return 'already_paid';
  end if;
  if v_order.payment_status not in ('pending','unpaid') then raise exception 'Order is not eligible for payment confirmation (status=%)',v_order.payment_status; end if;
  v_expected_minor:=round(v_order.total_amount*100)::bigint;
  if p_amount_minor<>v_expected_minor then raise exception 'Payment amount mismatch: expected % minor units, received %',v_expected_minor,p_amount_minor; end if;
  if not exists(select 1 from public.order_items oi where oi.order_id=p_order_id) then raise exception 'Order has no line items'; end if;
  if exists(select 1 from public.order_items oi where oi.order_id=p_order_id and oi.variant_id is null) then raise exception 'Order contains an item without a stock variant; manual reconciliation required'; end if;
  for v_item in select oi.variant_id,sum(oi.quantity)::integer as qty from public.order_items oi where oi.order_id=p_order_id group by oi.variant_id order by oi.variant_id loop
    update public.product_variants pv set inventory_quantity=pv.inventory_quantity-v_item.qty,updated_at=now() where pv.id=v_item.variant_id and pv.inventory_quantity>=v_item.qty;
    if not found then raise exception 'Insufficient stock for variant %; paid order requires manual reconciliation',v_item.variant_id; end if;
  end loop;
  update public.orders set payment_status='paid',status=case when status='pending' then 'confirmed' else status end,payment_provider='PayMongo',provider_reference=p_provider_reference,updated_at=now() where id=p_order_id;
  insert into public.payment_webhook_events(provider,event_id,order_id) values('paymongo',p_event_id,p_order_id);
  return 'confirmed_and_deducted';
end;
$$;
revoke all on function public.confirm_paymongo_order_paid(uuid,text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.confirm_paymongo_order_paid(uuid,text,text,bigint,text) to service_role;