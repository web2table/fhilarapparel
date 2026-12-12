-- Dedicated order assignment and fulfillment-only access.
create table if not exists public.order_fulfillment_assignments (
  order_id uuid primary key references public.orders(id) on delete cascade,
  staff_user_id uuid not null references auth.users(id) on delete cascade,
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default now()
);
create index if not exists fulfillment_assignments_staff_idx on public.order_fulfillment_assignments(staff_user_id, assigned_at desc);
alter table public.order_fulfillment_assignments enable row level security;
revoke all on public.order_fulfillment_assignments from anon, authenticated;
grant select on public.order_fulfillment_assignments to authenticated;
create policy fulfillment_assignment_read on public.order_fulfillment_assignments
 for select to authenticated
 using (staff_user_id = (select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') = 'management');

create policy orders_fulfillment_assigned_read on public.orders
 for select to authenticated
 using (
   (select auth.jwt()->'app_metadata'->>'role') = 'fulfillment'
   and exists (select 1 from public.order_fulfillment_assignments a
               where a.order_id = orders.id and a.staff_user_id = (select auth.uid()))
 );
create policy order_items_fulfillment_assigned_read on public.order_items
 for select to authenticated
 using (
   (select auth.jwt()->'app_metadata'->>'role') = 'fulfillment'
   and exists (select 1 from public.order_fulfillment_assignments a
               where a.order_id = order_items.order_id and a.staff_user_id = (select auth.uid()))
 );

create or replace function public.management_assign_fulfillment_order(p_order_id uuid, p_staff_user_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare target_role text;
begin
 if (auth.jwt()->'app_metadata'->>'role') <> 'management' then
   raise exception 'management role required';
 end if;
 select u.raw_app_meta_data->>'role' into target_role from auth.users u where u.id=p_staff_user_id;
 if target_role <> 'fulfillment' then raise exception 'target user must have fulfillment role'; end if;
 if not exists(select 1 from public.orders where id=p_order_id) then raise exception 'order not found'; end if;
 insert into public.order_fulfillment_assignments(order_id,staff_user_id,assigned_by,assigned_at)
 values(p_order_id,p_staff_user_id,auth.uid(),now())
 on conflict(order_id) do update set staff_user_id=excluded.staff_user_id,assigned_by=excluded.assigned_by,assigned_at=excluded.assigned_at;
end; $$;
revoke all on function public.management_assign_fulfillment_order(uuid,uuid) from public, anon;
grant execute on function public.management_assign_fulfillment_order(uuid,uuid) to authenticated;

create or replace function public.fulfillment_update_order_status(p_order_id uuid, p_status text)
returns void language plpgsql security definer set search_path = ''
as $$
declare current_status text;
begin
 if (auth.jwt()->'app_metadata'->>'role') <> 'fulfillment' then raise exception 'fulfillment role required'; end if;
 if p_status not in ('processing','shipped','delivered') then raise exception 'unsupported fulfillment status'; end if;
 if not exists(select 1 from public.order_fulfillment_assignments a where a.order_id=p_order_id and a.staff_user_id=auth.uid()) then raise exception 'order is not assigned to this staff account'; end if;
 select status into current_status from public.orders where id=p_order_id for update;
 if current_status is null then raise exception 'order not found'; end if;
 if not ((current_status in ('pending','confirmed') and p_status='processing') or (current_status='processing' and p_status='shipped') or (current_status='shipped' and p_status='delivered')) then
   raise exception 'invalid status transition: % to %',current_status,p_status;
 end if;
 update public.orders set status=p_status,updated_at=now() where id=p_order_id;
end; $$;
revoke all on function public.fulfillment_update_order_status(uuid,text) from public, anon;
grant execute on function public.fulfillment_update_order_status(uuid,text) to authenticated;
