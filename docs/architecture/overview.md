# FHILAR architecture baseline

## Initial shape
A TypeScript monorepo with independently deployable workspace frontends and shared, deliberately small packages. Begin as a modular monolith at the backend boundary; do not introduce microservices without a measured need.

- `apps/storefront`: public catalog, product detail, cart, customer account, checkout orchestration.
- `apps/management`: merchant operations, catalog/inventory, orders, fulfillment, promotions, reporting, staff.
- `apps/system-admin`: platform operations, configuration, security/audit visibility. This surface is privileged and must not share merchant-admin authorization.
- `packages/ui`: accessible presentational primitives only; no domain data access.
- `packages/design-tokens`: FHILAR palette, typography, spacing, motion and component tokens.
- `packages/contracts`: shared validated DTOs/schemas; never expose database rows wholesale.
- `supabase`: migrations, RLS, Edge Functions, tests.

## Boundaries
1. Features own their components, hooks, service adapters, schemas, and tests.
2. UI components do not call Supabase or PayMongo directly; use typed feature services.
3. Server/Edge Functions are the trust boundary for privileged operations and payment orchestration.
4. Validate inputs at every external boundary and authorize every object/action server-side.
5. Shared packages may not import from apps. Feature modules must not reach into another feature's internals; use public exports/contracts.
6. Keep payment state transitions explicit and persisted; treat provider webhooks as at-least-once delivery.

## CSS contract
- CSS Modules for component/feature styles.
- Design tokens via CSS custom properties in a single documented token layer.
- No broad element selectors, `!important`, ad-hoc global overrides, or cross-feature selectors.
- Global stylesheet is limited to reset, fonts, and tokens.
- Component variants are explicit classes/props; visual changes modify the owning component rather than patching downstream selectors.

## Environments
Separate local, preview/staging, and production Supabase projects and payment credentials. Production deploys require reviewed changes, successful CI, migrations reviewed for rollback/impact, and documented release evidence.
