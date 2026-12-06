-- Public storefront can read the published campaign settings; authenticated management
-- users can mutate them, with RLS enforcing app_metadata.role = 'management'.
GRANT SELECT ON public.storefront_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.storefront_settings TO authenticated;
