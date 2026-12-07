create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  address_line text not null,
  barangay text not null default '',
  city text not null,
  province text not null,
  postal_code text not null default '',
  latitude double precision,
  longitude double precision,
  is_default boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_addresses_coordinates_pair check ((latitude is null and longitude is null) or (latitude between -90 and 90 and longitude between -180 and 180))
);
alter table public.customer_addresses enable row level security;
revoke all on public.customer_addresses from anon, authenticated;
grant select,insert,update,delete on public.customer_addresses to authenticated;
create policy customer_addresses_own_rows on public.customer_addresses for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create trigger customer_addresses_updated_at before update on public.customer_addresses for each row execute function public.set_updated_at();
