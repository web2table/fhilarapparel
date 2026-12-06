# FHILAR Management Workspace

- Route: `/management` (for example, `https://<site>/management`).
- Access is granted only when the authenticated Supabase user's trusted `app_metadata.role` claim is exactly `management`.
- Assign this claim through a trusted Supabase Admin/API workflow; never let a customer update their own `app_metadata` or use editable `user_metadata` for authorization.
- Product and variant read/write access is enforced by database RLS. The storefront can read published products and active variants; management accounts can read and manage the catalog.
- System Admin remains a separate workspace and is not embedded in the customer account dashboard.
- Product editing currently supports a product plus its primary variant; multiple-variant management and direct Storage image upload are follow-up features.
