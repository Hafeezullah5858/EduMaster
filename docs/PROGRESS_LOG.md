# EduMaster progress log

## Source revision 0.5 — 2026-12-06
- Added authenticated, tenant-scoped class listing and creation API.
- Restricted class creation to school_admin and super_admin.
- Declared per-school class-name uniqueness in the Prisma schema; migration generation/application remains a release task.
- Added API startup guard against missing/placeholder/weak JWT signing secret.
- Tightened school registration DTO name and slug lengths.
- Hardened attendance date validation and UTC date normalization.
- Rewrote implementation status to distinguish present source from unfinished modules and unverified release gates.

## Verification
- Source inventory and edits inspected.
- Automated dependency installation, TypeScript compilation, Prisma client generation, database migration execution and runtime tests were not possible/attempted in this revision; therefore no passing-build claim is made.

## Build 0.9 — tenant-scoped portal access codes
- Added `PortalAccount` Prisma model and PostgreSQL migration.
- Added individual student/teacher/parent access-code issuance for school admins.
- Codes are generated with cryptographic randomness and stored only as bcrypt hashes; reset replaces the prior hash.
- Added tenant-aware portal login endpoint, five-attempt lockout, and eight-hour JWT issuance.
- Added endpoint documentation and production caveats.
- Validation performed: ZIP source extracted, JSON manifests parsed, endpoint references and schema relation placement inspected. Full NestJS/Prisma build and database migration execution were not possible because dependencies and a PostgreSQL instance are not present in this environment.


### Build 1.2 — portal API foundation
- Implemented a dedicated portal guard, separate from staff/admin JWT authentication.
- Added self-scoped student and parent read APIs and teacher self-profile API.
- Added endpoint documentation and implementation status.
- ZIP integrity and source-level checks are performed for this build; full dependency-backed compilation/database runtime tests remain blocked by unavailable installed dependencies/database in this environment.


## Build 1.3 — academic portal foundation
- Added school-scoped subjects, teacher/class assignments, timetable entries, homework, exams, and exam-result data models with SQL migration.
- Student portal learning endpoint returns only the linked student's class timetable, homework, exams, and results.
- Teacher workspace returns only assigned classes, timetable, and authored homework.
- Teachers can publish homework only to a class explicitly assigned to them.
- Payment gateway remains excluded; fee collection and payment recording remain admin-managed.
- Validation note: ZIP integrity and source-level checks are run for this build; Prisma generation/database migration and full API compilation require dependencies and a configured PostgreSQL environment.

### Build 1.4
- Added AcademicAdminModule and protected routes for subjects, class-teacher assignments, timetable, exams and exam results.
- Added validation DTOs and tenant-aware service checks, including schedule conflict and exam mark bounds.
- Registered module in AppModule and documented the API.
- Verification: source-level route/schema checks and ZIP integrity; full NestJS compilation/database tests not run because dependencies/database are not available in this environment.

### Build 1.5
- Added a school-scoped dashboard aggregation service and protected controller.
- Added summary metrics for student/staff/class/guardian/subject/exam/homework counts, attendance recorded today, and unpaid/overdue invoice totals.
- Added dashboard module registration and updated API/Web package versions to 1.5.0.
- Static source checks and ZIP integrity check performed; full dependency-backed compilation and database runtime tests remain outstanding.

## Build 1.6
- Implemented the web School Admin sign-in flow against the existing NestJS auth endpoint.
- Connected the dashboard to the protected school summary API and rendered the live counters and outstanding fee total.
- Added refresh, sign-out, request error/loading states, responsive metric cards, and Urdu RTL toggle.
- Source-level checks and ZIP integrity are run for this delivery. Full Next.js/NestJS compilation and authenticated browser/database testing still require installing dependencies and configuring PostgreSQL/API secrets.

## Build 1.7 — Student Management Web Screen
- Added a School Admin student-management section to the authenticated dashboard.
- The screen loads the tenant-scoped student list from `GET /students` and registers students through `POST /students`.
- Added admission/roll number, first name, last name, guardian name, and guardian phone fields, with loading, success, and error states.
- Added responsive student table and Urdu/English labels.
- No payment gateway added; fees remain manually administered.
- Validation in this environment: source-level checks and ZIP integrity. Full Next.js/NestJS compilation and database-backed API tests remain outstanding because dependencies/database are not provisioned here.

## Build 1.8 — 2026-12-07
- Implemented student update and soft-deactivation APIs with school-admin authorization and tenant-scoped class validation.
- Added Edit and Deactivate actions to the Admin student list; deactivation preserves historical academic and financial records.
- Updated API/Web package versions and implementation status.
- Verification: package JSON parsing, source assertions and archive integrity. Full dependency-backed builds and DB tests not run.

## Build 1.9 — Student data integrity and class assignment
- Fixed active student list behavior after soft deactivation.
- Added duplicate admission number conflict handling and normalized student text input.
- Improved DTO validation and added class assignment controls to the web student form.
- Full dependency-backed compilation and DB runtime tests remain outstanding.
- Extended the Build 1.9 Admin dashboard with a daily attendance screen using the existing date-scoped list and attendance upsert endpoints; added mobile-friendly date/status controls and Urdu labels.

## Build 1.10 — Fee administration workspace
- Added admin UI to create fee invoices, list invoice totals/payments/balances, and record manual payments.
- Restricted invoice listing to finance roles; validated status filter values.
- Online payment gateway remains intentionally excluded.
- Full dependency-based compilation and database/browser tests remain outstanding.

## Build 1.11 — Fee receipts
- Added tenant-scoped invoice receipt API with payment history and computed totals.
- Added authenticated print-receipt action to the finance UI.
- Preserved manual fee collection; no payment gateway.
- Full application compilation and database/browser integration tests remain outstanding.

## Build 1.12
- Added school-scoped teacher CRUD API with administrator-only authorization, duplicate employee-number handling, inactive filtering, and history-preserving deactivation.
- Added build notes. Full dependency-backed compile/database/browser validation remains outstanding.

## Build 1.13
- Added tenant-scoped Guardian CRUD, soft deactivation/reactivation, and student relationship management APIs.
- Added transactional primary-guardian assignment and link/unlink operations.
- Added role authorization and same-school validation for guardians and students.
- Full dependency-backed compilation and PostgreSQL tests remain pending.

## Build 1.14
- Implemented Super Admin tenant registry endpoints: overview, list schools, create school tenant, and update school status.
- Enforced `super_admin` role on every route; tenant creation starts in TRIAL and validates slug uniqueness.
- Kept suspended-tenant recovery possible for an already provisioned Super Admin.
- Remaining: Super Admin UI, secure initial admin invitation, subscription/plan management, and full integration tests.


## Build 1.15 — 2026-12-07
- Added role-aware Super Admin dashboard, tenant onboarding form, registry counts, and lifecycle status controls.
- Kept school administration dashboard separate; no online payment gateway.
- Validation limited to source assertions, JSON parsing, and archive integrity; full builds and DB tests remain outstanding.

## Build 1.16 — 2026-12-07
- Added expiring, revocable, one-time school administrator invitations.
- Stored SHA-256 token hashes rather than raw invitation tokens.
- Added transactional invitation acceptance and school-admin membership creation.
- Added SQL migration and API documentation; email delivery remains an external configuration task.


## Build 1.17
Added Super Admin subscription plan management, manual school subscription assignment and subscription history APIs; added school relation and migration for tenant-linked subscriptions.

## Build 1.18
- Enforced latest subscription lifecycle at staff API authorization and portal login.
- Added Super Admin alerts for expired, expiring-soon, and unassigned subscriptions.
- Added manual expiry status reconciliation endpoint; no background scheduler is claimed.
- Build/runtime validation remains pending a dependency-enabled environment and PostgreSQL.

## Build 1.19
- Implemented database-level tenant integrity trigger migration for core school-owned relationships.
- Added cross-school guardian/student link prevention.
- Added deployment caveats for pre-existing inconsistent data and incomplete base migration history.
- Validation scope: source assertions and archive integrity only; no live PostgreSQL migration or full application build was available.

## Build 1.20
- Fixed a critical defect in the Build 1.19 trigger helper: the root `schools` table is checked by its `id`, while child tables are checked by both `id` and `schoolId`.
- Added database-level prevention of tenant ownership reassignment on existing records.
- Added 10 static regression checks and a CI step. Live PostgreSQL testing remains pending.

## Build 1.21
Added migration prerequisite preflight and migration-chain static audit. Database execution remains pending; the incomplete initial migration history is explicitly documented as a production blocker.


## Build 1.22 — Role-based Flutter mobile portals
- Replaced the placeholder Flutter welcome shell with a real API-connected role portal application.
- Added separate Teacher, Student and Parent app entry points sharing one Flutter codebase.
- Added secure token storage, login form, API client, role-specific dashboards, student learning and fee views, parent child summaries, and teacher homework publishing.
- Added widget tests and a Flutter CI job.
- Validation in this environment: API tenant/migration static checks pass; Flutter SDK unavailable, so Flutter analyze/test/build remain pending in CI.


### Build 1.22 validation summary
- 15 mobile integration static assertions passed.
- Existing 10 tenant integrity and 10 migration-chain static checks passed.
- CI YAML parses and Dart delimiter check passed.
- Flutter and Node dependency-based builds remain unexecuted locally because the required SDK/dependencies are unavailable in this environment.

## Build 1.23 — Teacher mobile attendance and marks entry
- Added teacher-only roster and exam-list APIs for classes explicitly assigned to the signed-in teacher.
- Added teacher attendance upsert with active-student, school and class-assignment validation; teachers cannot mark attendance for students outside their assigned classes.
- Added teacher exam-result upsert with school/exam/class/student checks and a server-side maximum-marks validation.
- Added Flutter teacher portal screens to mark an individual student's attendance and enter/update an exam result. These workflows use the authenticated portal API; the server remains the authorization boundary.
- Added 14 source-level regression assertions and CI execution.
- Validation: teacher workflow checks 14/14, existing mobile integration checks 15/15, tenant checks 10/10, and migration-chain checks 10/10 passed. Flutter/Dart SDK, Node dependencies and PostgreSQL are not installed/available here, so formatter/analyzer, TypeScript build and database runtime tests remain unverified.

## Build 1.24
- Added secure student written homework submission workflow, one submission per homework/student, due-date enforcement, and teacher feedback APIs.
- Connected submission action and feedback display in the Student mobile app.
- Added PostgreSQL migration, DTO validation, and 13 static integration checks.
- Full Flutter, NestJS, Prisma, and PostgreSQL runtime validation still pending.


## Build 1.25
- Added teacher mobile homework submission review and feedback interface.
- Added automated static integration checks and CI wiring.
- Full Flutter/Node/PostgreSQL runtime validation and production baseline remain outstanding.


## Build 1.28
- Added a separate paginated/searchable Super Admin school registry endpoint; retained legacy endpoint compatibility.
- Added regression assertions and CI integration.

## Build 1.29 — Platform audit foundation
- Added indexed platform audit storage and a bounded Super Admin audit listing endpoint.
- Added transactional audit records for school creation/status, admin invitation create/revoke, subscription plan create/update, expiry reconciliation, and subscription assignments. The Super Admin UI now loads the paginated school list and recent audit entries.
- Added static regression suite and CI step. No PostgreSQL runtime migration or Nest build was run in this environment.

## Build 1.30 — Manual subscription payment ledger
Added school-scoped manual PKR payment records, receipt numbers/detail endpoint, paginated history and totals, and transactional audit logging. Added Super Admin billing UI for manual payment entry and printable receipts. No payment gateway. Runtime/database validation remains outstanding.


## Build 1.31
- Added Super Admin subscription plan management UI and per-school plan assignment workflow.
- Added a focused static regression suite.


### Build 1.32 — Invitation lifecycle
- Added derived invitation statuses for Super Admin visibility.
- Hardened one-time acceptance with an atomic claim, school-admin membership creation, and acceptance audit event.
- Added 11 static regression checks and CI wiring for plan and invitation suites.
- Email delivery and runtime/database verification remain blocked by missing provider credentials and environment.


### Build 1.33 — 2026-12-07
- Added platform-wide module policy and per-school override data models, migration, audited Super Admin API, effective-policy calculation, and reset-to-default endpoint.
- Added 16 static regression checks and CI invocation.
- Full route/UI/mobile enforcement is still outstanding; this build is a working snapshot, not production-ready.


## Build 1.35 — Super Admin API and Web control-plane completion increment
- Enforced global and per-school module `enabled` policies at the staff API boundary for students, teachers, guardians/parents, attendance, classes/subjects, fees, timetable, and examinations/results. Global disable takes precedence; `visible` remains a navigation/display setting and is not treated as authorization.
- Enforced the global/per-school Teacher, Student, and Parent app switches in the portal authentication guard, plus route-specific checks for messaging, homework, attendance, exams/results, and portal identity areas.
- Added an authenticated effective module-policy endpoint for school dashboards. The School Admin web workspace now hides its student, fee, and attendance panels when the effective policy is disabled or invisible.
- Added Super Admin web controls for global module enable/visibility and per-school enable/visibility overrides, including reset-to-platform-default.
- Added audited Super Admin school profile updates (name, contact email/phone, preferred locale) and a web editor.
- Added paginated/searchable platform user listing and audited account activate/suspend controls. Self-suspension is rejected.
- Added static regression checks for the new API enforcement, effective policy endpoint, web controls, school profile and user lifecycle.
- Verification in this environment: all Python source regression scripts passed; TypeScript/TSX syntax transpilation passed for 55 files. Full NestJS/Next production builds, Prisma generation, PostgreSQL migration/runtime tests, and Flutter builds remain unverified because project dependencies and a configured PostgreSQL/Flutter environment are not available.


## Build 1.36 — Super Admin platform operations
- Added allowlisted, validated platform settings for brand name, default locale, PKR currency, timezone, maintenance mode, upload limit and session lifetime; every update is audited. Maintenance mode is enforced by staff and portal guards, and configured session lifetime is applied to newly issued staff and portal JWTs. Upload limit, branding and timezone still require wiring into their respective runtime/UI components.
- Added global or school-targeted announcements with role audiences, activation, start/end windows, audit events and an authenticated school announcement feed.
- Added school-scoped support ticket submission/listing and Super Admin ticket triage (status/priority/assignment/resolution notes), with audit events.
- Added Super Admin web controls for platform settings, announcements and support ticket triage, plus School Admin support submission/status view and announcement display.
- Added additive PostgreSQL migration for platform settings, announcements and support tickets. It depends on the pre-existing `schools` table; the repository still needs a reviewed full initial baseline migration before fresh-database provisioning.
- Added static regression checks for schemas, migrations, authorization, audit events and web controls. Full database execution and production builds remain pending.


## Build 1.37 — Super Admin operational reports
- Added bounded (10,000 row) CSV exports for school registry, subscription assignments and manually recorded SaaS collections. CSV values are quoted and spreadsheet formula prefixes are neutralized.
- Added Super Admin-only report routes and dashboard export controls.
- No online payment gateway introduced; collections remain manually recorded in PKR.


## Build 1.38 — Super Admin invitation and renewal operations UI
- Added Super Admin web workflow to issue, list, revoke and review school administrator invitations, including lifecycle status and one-time private token display/copy.
- Added subscription expiry alert dashboard and manual expiry reconciliation action.
- No automatic email/SMS delivery or scheduled expiry worker is claimed; those still require provider/deployment configuration.


## Build 1.39 — School registry web operations
- Connected the Super Admin school registry UI to the paginated search/filter API with server-side page navigation, name/slug/email/phone search and status filtering.
- Retained the broader school list for billing, invitations and school-level module policy selectors.
- Added regression checks for the registry's web filters and pagination.


## Build 1.40 — Staff account login lockout
- Added failed-login attempt counters, temporary lockout timestamp and last-login timestamp to the User model with an additive PostgreSQL migration.
- Staff login now applies a five-failure, 15-minute account lockout, resets counters after successful password validation, and writes an audit event when a lockout is triggered.
- Super Admin can inspect lockout state and clear a lockout through an audited endpoint and web control.
- This is account-level throttling; production deployment should additionally apply IP/device rate limiting at the edge. MFA, password recovery and persistent session/device revocation remain outstanding.


## Build 1.41 — One-time password recovery and session invalidation
- Added Super Admin-issued, 60-minute password reset tokens; only SHA-256 token hashes are stored and prior unused tokens are revoked.
- Added public token redemption with minimum 12-character password validation, atomic one-time token claiming, password rehashing and audit logging.
- Added a login-page reset form for the one-time token flow. Delivery remains private/manual because no email provider is configured.
- Added staff JWT token-version claims. Password reset and Super Admin account status changes increment the version, invalidating previously issued staff JWTs.
- Added an additive password-reset-token migration and user token-version migration. Existing mobile portal JWTs remain separately governed by portal-account state and are not revoked by staff password reset.


## Build 1.42 — Portal session revocation on code lifecycle changes
- Added a token-version counter to portal accounts and an additive PostgreSQL migration.
- Portal JWTs now include the account token version; the portal guard revalidates it on every request.
- Reissuing or revoking an individual student/teacher/parent access code increments the token version, invalidating previously issued portal sessions.
- This provides account-wide session invalidation; device-specific session inventory and selective device revocation remain outstanding.


## Build 1.43 — Authenticator MFA for staff accounts
- Added TOTP authenticator enrollment, confirmation, disable and status endpoints. MFA secrets are encrypted at rest with AES-256-GCM using the deployment-provided `MFA_ENCRYPTION_KEY`.
- Login requires a current six-digit authenticator code when MFA is enabled. Eight one-time recovery codes are generated at enrollment; only their hashes are stored and each code is consumed once.
- MFA enable/disable increments the staff token version and invalidates existing sessions. Invalid MFA attempts share the five-failure/15-minute account lockout policy.
- Added Super Admin web enrollment/disable controls and one-time recovery-code display/copy; login supports authenticator or recovery code.
- Added source regression checks and a runtime crypto test covering the RFC 6238 TOTP vector, Base32, six-digit verification and AES-256-GCM roundtrip.
- Deployment requirement: set and securely back up a stable 32-byte hexadecimal `MFA_ENCRYPTION_KEY`. Losing or changing it without a planned key rotation prevents users from decrypting their stored MFA secrets.


## Build 1.44 — Persistent staff sessions and device revocation
- Added persisted staff sessions with device/browser label, user agent, issue time, expiry and revocation timestamp. Staff JWTs now carry a session ID and the API guard verifies the backing session on every request.
- Added authenticated endpoints to list/revoke a user's own sessions and revoke all own sessions.
- Added Super Admin endpoints and web controls to inspect sessions, revoke an individual session or revoke all sessions for an account. Sensitive revocations are audited.
- Password reset, MFA enable/disable and Super Admin account status changes revoke existing staff sessions as well as incrementing the account token version.
- Portal account sessions remain separately invalidated by portal token-version changes when access codes are reissued or revoked.


## Build 1.45 — Runtime platform branding and public configuration
- Added a public, non-secret platform configuration endpoint exposing only brand name, default locale, PKR currency, timezone and maintenance state.
- The web workspace now consumes the configured brand name and default language and displays a maintenance notice.
- Upload-size and timezone settings remain stored in the settings registry but need wiring into future upload/date-processing modules.


## Build 1.46 — Super Admin system health view
- Added a Super Admin-only operations health endpoint that checks API availability, PostgreSQL connectivity, process uptime and presence/strength of required environment configuration without exposing secret values.
- Added a web dashboard health panel for API/database status and JWT/MFA/database configuration readiness.
- This is a live connectivity/configuration check, not a substitute for scheduled backup monitoring, restore verification, vulnerability scanning or production observability.


## Build 1.47 — Filterable audit console
- Added action, entity type and date-range filters to the paginated Super Admin audit listing API.
- Added matching web filters, page navigation and CSV export using the same filter criteria. Date range validation rejects malformed or reversed ranges.


## Build 1.48 — Append-only platform audit storage
- Added a PostgreSQL trigger that rejects UPDATE and DELETE operations on `platform_audit_logs`, making audit records append-only for normal database roles.
- Audit creation remains transactional with the corresponding Super Admin mutation; listing and CSV export remain read-only.
- This improves database-level immutability but is not equivalent to external WORM storage or protection from a PostgreSQL superuser; external log shipping/retention remains a production hardening task.


## Build 1.49 — Secure first Super Admin bootstrap
- Added an idempotent bootstrap command that provisions an internal platform school and first Super Admin membership after reviewed database migrations are applied.
- Requires explicit owner-supplied email, name and a minimum 12-character password for new accounts; no default credential is embedded or printed.
- Existing account password changes require an explicit `SUPER_ADMIN_RESET_PASSWORD=1` flag and revoke existing sessions. Bootstrap action is audited.
- Added deployment runbook instructions and static checks. Execution still requires the real configured PostgreSQL database and generated Prisma Client.


## Build 1.50 — PostgreSQL database preparation
- Added the first PostgreSQL baseline migration for the 11 core tables previously assumed to exist.
- Added the four core enum types; the existing portal-account migration supplies the fifth enum. The baseline plus additive migrations cover all 34 Prisma model tables.
- Avoided a duplicate school-subscription foreign key by leaving its creation to the existing dedicated additive migration.
- Added a PostgreSQL migration lock file and expanded the read-only preflight to verify baseline tables, required columns and enum types.
- Expanded migration-chain static tests for baseline order, schema/table coverage, enum coverage and the foreign-key handoff.
- All 21 Python static regression scripts pass. PostgreSQL execution, Prisma validation/generation and production builds remain unverified until a real staging PostgreSQL environment and dependencies are available.


## Build 1.51 — Supabase PostgreSQL connection configuration
- Split Prisma runtime `DATABASE_URL` from migration/admin `DIRECT_URL` using Prisma's datasource `directUrl` setting.
- Added a Supabase-specific environment template: Session Pooler for persistent API runtime, Direct or Session Pooler for migrations/backup, SSL required, and a conservative initial runtime connection limit.
- Updated migration, backup and schema-preflight helpers to use `DIRECT_URL`; no real credentials are included.
- Added a Supabase setup/runbook covering IPv4/IPv6, safe fresh-database checks, password handling and migration commands.
- No connection to the user's Supabase project has been made and no migration has been applied. Live validation remains pending secure environment configuration and PostgreSQL client/dependency availability.


## Build 1.58 — Super Admin operational alert API
- Added authenticated, Super Admin-only endpoints to list/filter operational alerts, acknowledge open alerts and resolve active alerts.
- Added pagination limits, critical-open summary count, actor/timestamp tracking and guarded lifecycle transitions.
- Added a trusted server-side alert recording service with stable-key deduplication, recurrence counts and automatic reopening on recurrence; no public event-ingestion route was exposed.
- Registered the module in NestJS and added 11 focused static regression checks.
- All 25 Python static regression scripts and the separate 13-check admissions workflow suite pass. API compilation, Prisma client generation, live monitor integration, Admin UI and notification delivery remain pending dependency-backed staging validation.

## Build 1.59 — Verified Database Backup & Restore Automation
- Added custom-format PostgreSQL backups with archive readability verification, SHA-256 checksum, JSON manifest, restrictive permissions, overlap lock, failure/success status, and configurable local retention.
- Added optional rclone crypt off-site copy and a daily cron template.
- Added a checksum-verified restore path targeting a separate empty recovery database with explicit confirmation; no destructive production restore behavior.
- Added static regression checks. Host scheduling, off-site credentials, actual database backup, and isolated restore drill remain deployment tasks.


## Build 1.61 — Login security monitoring
- Audited successful/failed staff and portal sign-ins, lockouts and MFA failures; unknown identifiers are hashed and secrets are never recorded.
- Staff sessions now record request IP alongside device/browser metadata.
- Added a Super Admin-only 24-hour security overview API and dashboard panel; existing session revocation/unlock controls remain in place.
- Added 15 focused static checks. The complete 28-script Python static suite and admissions workflow checks pass. Full dependency-backed compilation, Prisma generation, live database validation, attack simulation, and gateway-level rate limiting remain outstanding.
\n- Build 1.62: added process-local API authentication rate limiting for login, portal login, password reset, and invitation acceptance; see BUILD_1.62_RATE_LIMITING_SESSION_SECURITY.md. Shared Redis limiting remains required before multi-instance production.\n