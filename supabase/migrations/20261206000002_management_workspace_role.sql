-- Rename the trusted catalog operator role from marketing to management.
-- This does not grant System Admin access; the workspaces remain separate.
drop policy if exists products_marketing_write on public.products;
drop policy if exists products_public_active_or_marketing on public.products;
drop policy if exists variants_marketing_write on public.product_variants;
drop policy if exists variants_public_active_product_or_marketing on public.product_variants;
create policy products_management_write on public.products
 for all to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role') = 'management')
 with check ((select auth.jwt()->'app_metadata'->>'role') = 'management');
create policy products_public_active_or_management on public.products
 for select to anon, authenticated
 using (status = 'active' or (select auth.jwt()->'app_metadata'->>'role') = 'management');
create policy variants_management_write on public.product_variants
 for all to authenticated
 using ((select auth.jwt()->'app_metadata'->>'role') = 'management')
 with check ((select auth.jwt()->'app_metadata'->>'role') = 'management');
create policy variants_public_active_product_or_management on public.product_variants
 for select to anon, authenticated
 using (
  (is_active and exists (select 1 from public.products p where p.id = product_variants.product_id and p.status = 'active'))
  or (select auth.jwt()->'app_metadata'->>'role') = 'management'
 );
