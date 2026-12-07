-- The trusted catalog operator role was renamed from "marketing" to "management".
-- Normalize existing Supabase Auth app metadata so previously provisioned workspace
-- accounts continue to route into the workspace and satisfy current RLS policies.
update auth.users
set raw_app_meta_data = jsonb_set(
  coalesce(raw_app_meta_data, '{}'::jsonb),
  '{role}',
  '"management"'::jsonb,
  true
)
where raw_app_meta_data ->> 'role' = 'marketing';
