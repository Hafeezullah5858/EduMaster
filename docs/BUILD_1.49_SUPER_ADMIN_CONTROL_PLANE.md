# EduMaster Build 1.49 — Super Admin control-plane source package

## Super Admin web/API scope in this package

- Platform overview, tenant registry search/filter/pagination, school status and profile management.
- School Admin invitation lifecycle: issue, list, revoke and one-time token delivery display.
- Subscription plan/assignment workflows, manual PKR subscription payment ledger, expiry alerts and reconciliation.
- Global and per-school module/app policies, server-side API enforcement, portal feature enforcement and School Admin navigation visibility.
- Platform user search/list, activate/suspend, lockout inspection/unlock, one-time password reset, staff MFA, persistent staff session inspection and revocation.
- Portal access-code reissue/revocation invalidates older portal sessions.
- Filterable, paginated audit console, CSV export and PostgreSQL append-only audit trigger.
- Platform announcements with school/role targeting and active windows; authenticated school announcement feed.
- School-scoped support ticket submission and Super Admin triage.
- Platform settings, public non-secret branding configuration, maintenance mode enforcement, configured session lifetime, system health checks.
- CSV exports for schools, subscriptions and manually recorded collections.
- Explicit, audited first Super Admin bootstrap command.

## Validation performed for this source package

- All 20 Python static regression scripts pass.
- MFA runtime crypto checks pass: RFC 6238 TOTP vector, Base32 roundtrip, six-digit verification, AES-256-GCM roundtrip and one-time recovery-code checks.
- TypeScript/TSX syntax transpilation passed for 59 files.
- CI YAML, package JSON and bootstrap script syntax checks passed.

## Not a production certification

- Full initial PostgreSQL baseline migration for all 34 Prisma models is still missing; current migrations are additive and depend on existing base tables. Create/review the baseline before provisioning a fresh production database.
- NestJS/Next.js production builds, Prisma validation/generation, PostgreSQL migration/runtime tests and end-to-end tenant/security tests were not run because Node dependencies and PostgreSQL are unavailable in this workspace.
- Flutter SDK/build verification was not available.
- External email/SMS/push delivery requires provider credentials and integration. Announcements are persisted and exposed through authenticated APIs; delivery is not claimed.
- Backup scheduling, encrypted off-site retention and restore drills must be configured on the production host.
- Brand/default locale are consumed by the web workspace. Timezone and upload-size settings remain stored for later wiring into date/upload services.
- External WORM audit log shipping, edge IP/device rate limiting, privacy/legal review and independent security review remain production hardening tasks.

This package is the Super Admin source/API/web implementation stage, not a live application or a production-ready ERP release.
