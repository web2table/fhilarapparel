-- Marketing product catalog authorization is isolated from System Admin.
-- Trusted assignment is via Supabase auth.users.raw_app_meta_data role = 'marketing'.
drop policy if exists products_admin_write on public.products;
drop policy if exists products_public_active_or_admin on public.products;
create policy products_marketing_write on public.products
 for all to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role') = 'marketing')
 with check ((select auth.jwt()->'app_metadata'->>'role') = 'marketing');
create policy products_public_active_or_marketing on public.products
 for select to anon, authenticated
 using (status = 'active' or (select auth.jwt()->'app_metadata'->>'role') = 'marketing');

drop policy if exists variants_admin_write on public.product_variants;
drop policy if exists variants_public_active_product_or_admin on public.product_variants;
create policy variants_marketing_write on public.product_variants
 for all to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role') = 'marketing')
 with check ((select auth.jwt()->'app_metadata'->>'role') = 'marketing');
create policy variants_public_active_product_or_marketing on public.product_variants
 for select to anon, authenticated
 using (
  (is_active and exists (select 1 from public.products p where p.id = product_variants.product_id and p.status = 'active'))
  or (select auth.jwt()->'app_metadata'->>'role') = 'marketing'
 );
