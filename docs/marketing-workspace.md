# FHILAR Marketing Workspace

- Route: `/marketing` (for example, `https://<site>/marketing`).
- Access is granted only when the authenticated Supabase user's trusted `app_metadata.role` claim is exactly `marketing`.
- Assign this claim through a trusted Supabase Admin/API workflow; never let a customer update their own `app_metadata` or use editable `user_metadata` for authorization.
- Product and variant read/write access is enforced by database RLS. The storefront can read published products and active variants; marketing accounts can read and manage the catalog.
- System Admin remains a separate workspace and is not embedded in the customer account dashboard.
- Product editing currently supports a product plus its primary variant; multiple-variant management and direct Storage image upload are follow-up features.
