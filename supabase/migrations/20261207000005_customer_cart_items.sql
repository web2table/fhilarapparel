create table if not exists public.customer_cart_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  product_name text not null,
  variant_label text not null default '',
  unit_price numeric(12,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 99),
  image_url text,
  updated_at timestamptz not null default now(),
  primary key (user_id, variant_id)
);
alter table public.customer_cart_items enable row level security;
create policy "Customers can view own cart" on public.customer_cart_items for select to authenticated using (auth.uid() = user_id);
create policy "Customers can add to own cart" on public.customer_cart_items for insert to authenticated with check (auth.uid() = user_id);
create policy "Customers can update own cart" on public.customer_cart_items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Customers can delete own cart" on public.customer_cart_items for delete to authenticated using (auth.uid() = user_id);
