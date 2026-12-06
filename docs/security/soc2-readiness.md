# Security & SOC 2 readiness baseline

## Important
This is a control-design starting point, **not a SOC 2 attestation or a claim of compliance**. SOC 2 is an independent examination of controls against applicable Trust Services Criteria over a defined scope and period. Readiness requires organizational policies, implementation, evidence of operation, and independent auditor assessment.

## Control themes to operationalize
- **Governance & risk:** named control owners, risk register, policies, vendor reviews, exception tracking.
- **Identity & access:** MFA for privileged users, least privilege, separate admin roles, joiner/mover/leaver process, periodic access reviews.
- **Change management:** protected branches, peer review, CI checks, traceable approvals, release records, rollback plans.
- **Secure development:** threat modeling, dependency scanning, secret scanning, SAST, tests, vulnerability remediation SLAs.
- **Data protection:** data inventory/classification, minimization, retention/deletion, encryption in transit and at rest, backups and restore tests.
- **Logging & monitoring:** security-relevant events, privileged actions, payment events, alerting, protected log retention; never log secrets or full payment credentials.
- **Incident response:** documented playbooks, escalation contacts, tabletop exercises, post-incident reviews.
- **Availability & recovery:** service objectives, backup schedules, recovery objectives, tested restore procedures.
- **Third parties:** due diligence and ongoing review for Supabase, PayMongo, hosting, email, and other vendors; record shared-responsibility boundaries.
- **Privacy:** lawful purpose, notices, consent where required, rights handling, breach process and Philippine Data Privacy Act obligations as applicable.

## Engineering gates (baseline)
- No secrets in git, client bundles, logs, or screenshots.
- Supabase RLS enabled and tested for every exposed table; deny by default.
- Service-role credentials only in trusted server runtime; never browser code.
- Payment amount/currency/order ownership computed and checked server-side.
- PayMongo webhook signature verified against raw request bytes; idempotency and replay-safe event handling; reconcile asynchronous state.
- Authorization checks on each request/action, not only route guards.
- Rate limits and abuse controls for auth, checkout, OTP, and public endpoints.
- Automated tests for tenant/role boundaries, checkout invariants, webhook duplicate/out-of-order cases.
- Secure headers, CSP appropriate to integrations, dependency updates, and vulnerability response process.

## Evidence register (to build)
Map each scoped control to: owner, policy/procedure, implementation location, evidence source, review cadence, exceptions, and operating period. Preserve CI logs, access reviews, incident exercises, backup restore results, vendor assessments, and release approvals with appropriate retention/access controls.

## Open decisions before production
- Formal system scope and Trust Services Criteria selected with auditor/advisor.
- Data classification, retention, privacy and breach workflows.
- Identity provider/MFA strategy for staff and platform admins.
- Logging/monitoring provider, alert ownership, retention and access.
- Backup RPO/RTO and restore validation cadence.
- Vendor risk and contract review, including payment provider responsibilities.
