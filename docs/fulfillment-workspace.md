# FHILAR Fulfillment Workspace

## Staff entry point
The storefront's existing Account/sign-in entry is the shared authentication gateway. After Supabase authentication, trusted `app_metadata.role` routes users:
- `management` → `#/management`
- `fulfillment` → `#/fulfillment`
- ordinary customer → storefront

Direct route: https://web2table.github.io/fhilarapparel/#/fulfillment.

## Provision a staff account
Create the user through Supabase Auth, then set trusted **app metadata** (not user-editable user metadata) to `{ "role": "fulfillment" }`. Use Supabase Dashboard Auth user details or a server-side Admin API operation. Never expose the service-role key in the storefront. Staff must sign out and sign in again to refresh JWT app metadata.

## Assign orders
Management → Orders → open order → Fulfillment assignment. Enter the Auth user UUID for the staff member and assign/reassign. The database RPC verifies the caller's management role and checks that the target account's trusted app metadata role is exactly `fulfillment`.

## Access boundaries
The migration creates assignment rows with one current staff assignment per order. RLS lets staff read only their own assignment rows, orders assigned to them, and those orders' items. Staff cannot directly update order rows; a security-definer RPC verifies assignment and permits only sequential transitions:
- pending/confirmed → processing
- processing → shipped
- shipped → delivered

Payment state is not changed by fulfillment. Assignment and status writes are server-validated; do not rely on client-side role checks.

## Deployment
The migration `20261212000003_fulfillment_workspace.sql` is tracked in the repo and was applied to the linked Supabase project. The React workspace and CSS are deployed through the GitHub Pages workflow.

J&T sandbox calls are **not yet surfaced as workspace buttons**. The separately deployed sandbox adapter remains credential-gated and its endpoint/signature contract needs confirmation from J&T PH before wiring waybill/print/tracking actions.
