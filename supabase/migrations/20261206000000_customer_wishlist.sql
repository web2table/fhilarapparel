create table if not exists public.customer_wishlist (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

alter table public.customer_wishlist enable row level security;

revoke all privileges on table public.customer_wishlist from anon;
revoke references, trigger, truncate on table public.customer_wishlist from authenticated;
grant select, insert, delete on public.customer_wishlist to authenticated;

drop policy if exists "Users read own wishlist" on public.customer_wishlist;
create policy "Users read own wishlist"
  on public.customer_wishlist for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users add to own wishlist" on public.customer_wishlist;
create policy "Users add to own wishlist"
  on public.customer_wishlist for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users remove from own wishlist" on public.customer_wishlist;
create policy "Users remove from own wishlist"
  on public.customer_wishlist for delete to authenticated
  using ((select auth.uid()) = user_id);
