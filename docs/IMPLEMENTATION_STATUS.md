# EduMaster implementation status — verified source inventory

## Admin upgrade verification — 2026-12-08
- School Admin web workflows now include admissions intake/review, student/teacher/guardian management, guardian-student linking, class and subject setup, class-teacher assignment, weekly timetable, exam creation and result entry.
- Admission approval atomically creates the student and a school-scoped primary guardian profile/link. Guardian portal access codes still require the School Admin to issue a separate individual code.
- Library module now includes school-scoped book catalogue CRUD, inventory counts, book issue/return, due-date and overdue filtering. Issuing, returning and deactivating books use Serializable transactions; a book cannot be deactivated while copies remain on loan. Database checks enforce copy counts, non-negative fines and same-school book/student references.
- Transport module now includes school-scoped route and vehicle registration, driver details, student pickup assignments, monthly transport charges and soft deactivation. Assignment capacity is checked inside Serializable transactions; database triggers enforce same-school route, vehicle and student references.
- Fee payments and timetable writes use Serializable transactions to protect balances and scheduling from concurrent writes. Academic write routes and Teacher/Guardian routes require school context; resource IDs are UUID-validated.
- Prisma schema generator/enums and missing AdmissionApplication inverse relations were corrected. The Library schema and additive migration are included.
- GitHub Actions verification: Admin regression scripts passed, Next.js web build passed, Prisma Client generation passed, and NestJS API build passed on `edumaster-admin-upgrade`.
- These are build and static regression results only. No live PostgreSQL migration was applied, no database-backed API integration/E2E suite was run, and no production deployment was performed. Do not treat this branch as a live or production-ready deployment.


## Build 1.57 — database integrity and operational alert foundation
- Corrected duplicate `School.admissionApplications` declarations and added a regression test for duplicate Prisma model fields.
- Added the operational alert database model and migration for backup failure, server connection loss, unauthorized login attempts, data sync failure and low storage capacity.
- Added database-level same-school reference checks and immutable tenant ownership for additional school-owned records introduced by later modules.
- Alert records support severity, open/acknowledged/resolved status, deduplication, occurrence counts and optional school association.
- Static regression suite passes; Prisma CLI validation and live PostgreSQL execution are not verified. The alert workers, API lifecycle, Admin UI and delivery channels are still outstanding. See `docs/BUILD_1.57_DATABASE_ALERTS.md`.

## Present in this source package
- Next.js bilingual login and role-aware School Admin/Super Admin dashboard shell with English/Urdu direction switching; School Admin has student, fee and attendance panels, while the Super Admin dashboard has tenant, subscription, billing, user, module, settings, announcement, support and reporting controls.
- Flutter English/Urdu Teacher, Student and Parent portal entry points with secure token storage and API-connected learning/communication workflows; not yet complete store-ready apps.
- NestJS API foundation, health endpoint, DTO validation, JWT bearer authentication and Prisma/PostgreSQL integration.
- School registration/login with password hashing and school membership token claims.
- School Admin web workflows for admissions, teacher and guardian records, guardian/student relationships, classes, subjects, teacher assignments, timetable, exams, results, library circulation and transport routes/fleet/assignments.
- School-scoped library book catalogue and loan API with serializable issue/return inventory updates and a migration for `library_books` and `library_loans`.
- School-scoped transport route, vehicle and student assignment API with capacity enforcement and a migration for `transport_routes`, `transport_vehicles` and `transport_assignments`.
- School-scoped student list/create/read endpoints.
- School-scoped attendance list/mark endpoints with duplicate-per-day upsert.
- School-scoped fee invoice creation/listing and payment recording with transaction, balance check and overpayment prevention.
- School-scoped class list/create endpoints; class creation is restricted to school_admin and super_admin. Prisma schema declares per-school class-name uniqueness.
- Docker Compose PostgreSQL service and environment template.

## Security and correctness improvements in this revision
- API startup now refuses to run when JWT_ACCESS_SECRET is missing, a placeholder, or shorter than 32 characters.
- Attendance date query is checked as a real YYYY-MM-DD calendar date; date values are normalized to UTC midnight.
- Registration DTOs enforce reasonable name/slug lengths; global ValidationPipe rejects unknown properties.
- Prisma schema declares class-name uniqueness within each school; the database baseline is now included in the Database Preparation work package and still requires execution/verification against a real PostgreSQL instance.

## Super Admin control-plane additions in Build 1.35
- Super Admin can edit school profile contact details and preferred locale; updates are audited transactionally. The registry web UI supports server-side pagination, search and status filters.
- Super Admin can search/list platform users and activate/suspend accounts; account status changes are audited and self-suspension is blocked.
- Global and school module policies are enforced on mapped staff API routes. Portal login checks global/school mobile-app switches and mapped portal feature switches.
- An authenticated effective-policy endpoint feeds School Admin UI visibility. Existing School Admin student, fees, and attendance panels are hidden when their effective policy is disabled or invisible.
- Super Admin web UI now exposes global module toggles, per-school overrides and reset actions.

## Platform operations added in Build 1.36
- Allowlisted platform settings with validation and audit logging (brand, locale, PKR currency, timezone, maintenance mode, upload limit and session lifetime). Maintenance mode is enforced on staff and portal API access; session lifetime applies to newly issued JWTs. Brand and default language are consumed by the web workspace; upload limit and timezone values remain stored but need wiring into future upload/date-processing modules.
- Targeted platform announcements, role audiences, active windows, audit logging and school-facing announcement feed. External email/SMS/push delivery providers are not configured.
- School-scoped support ticket submission and listing; Super Admin can triage status, priority, assignment and resolution notes.
- Super Admin can export school registry, subscription and manual collection CSV reports with bounded rows and spreadsheet formula mitigation. The web dashboard includes school-admin invitation lifecycle controls and subscription expiry alerts/manual reconciliation.
- Additive migration creates platform settings, announcements and support ticket tables; it still assumes the existing schools base table.

## Not implemented / not verified — do not represent as production-ready
- Staff accounts now have a five-failure/15-minute lockout, last-login tracking and audited Super Admin unlock control. Super Admin can issue one-time password reset tokens; the public reset flow hashes passwords, atomically consumes tokens and invalidates old staff JWTs through token-version checks. Authenticator-app TOTP MFA is implemented for staff accounts, with encrypted secrets and one-time recovery codes. Remaining security work: email/phone verification, edge IP/device rate limiting and mobile portal device inventory. Staff sessions now have persistent records, device/browser labels, expiry and individual/all-session revocation. Super Admin can inspect and revoke staff sessions. Portal access-code reissue/revocation now invalidates all prior sessions for that portal account.
- Full staff/teacher, parent and student identity lifecycle and role-specific dashboards.
- Complete homework administration/grading UI, generated report cards/transcripts and advanced result analytics; the current Academic Admin UI supports exam creation and individual result entry.
- HR employee records, staff attendance/leave, payroll runs/items and manual payroll payments are now implemented in the School Admin web/API scope; accounting chart-of-accounts, balanced journal entries, trial balance and ledger APIs/UI are also present. These features have static regression coverage and successful API/web build evidence, but still require real PostgreSQL execution and end-to-end finance/payroll verification. Transport management is implemented in School Admin web/API; parent/student transport views and driver/mobile workflows remain outstanding.
- Text-based student homework submission, teacher review/grading, parent-teacher messaging, role-targeted announcements, database-backed in-app notifications and limited offline queues for Student homework / Teacher attendance are implemented in source. File/attachment submission, learning-material downloads, offline retry/conflict resolution and manual queue recovery remain outstanding. External SMS/WhatsApp/push delivery is intentionally excluded; notifications are in-app only.
- Online payment gateway integration is intentionally excluded; payments are manually recorded. External payment processor webhooks/refunds/settlement are therefore not part of the agreed scope.
- PostgreSQL row-level security, external WORM audit log shipping/retention, edge IP/device rate limiting and independent security review. Audit rows are append-only via a PostgreSQL trigger, but database superusers can still bypass that protection.
- Automated API unit/integration/E2E coverage, live tenant-isolation tests, PostgreSQL migration execution and runtime smoke tests remain outstanding. The development branch contains 53 Python static regression scripts; Next.js build, Prisma Client generation, NestJS TypeScript build, Flutter analysis/tests and Android/iOS debug builds have passed on recent CI revisions, but the latest complete static-suite run exposed stale/broken assertions and is being repaired. Treat static checks as source checks, not runtime proof.
- Production deployment, domain/TLS, managed database, backup/restore drills, monitoring, CI/CD, privacy/terms and Android/iOS signing/store release.



## Database Preparation — Build 1.50 work in progress
- Added a first-position PostgreSQL baseline migration for the 11 core tables absent from the prior migration history.
- Baseline creates the four core enums; the existing portal-account migration creates the fifth enum. Existing 23 migration-created tables plus the 11 baseline tables now cover all 34 Prisma models by table mapping.
- Expanded the SQL preflight to check all core baseline tables, required baseline columns and four enums before applying later migrations.
- Expanded static migration-chain checks to verify model/table coverage, enum coverage, baseline ordering and required guard/audit migrations.
- Not yet certified: SQL has not been applied to a live PostgreSQL server; Prisma validate/generate and Nest/Next/Flutter production builds remain unavailable in this workspace. The baseline and migration chain must be run on a disposable PostgreSQL database before production use.

## Release rule
This is an incremental development source build, not a completed commercial ERP. Do not onboard paying schools or expose it publicly until the outstanding items above are implemented and verified. Live deployment also requires owner-controlled hosting/domain credentials and, for payments and app stores, the relevant merchant and developer accounts.

## Portal access-code authentication (Build 0.9 work)
- Added tenant-scoped PortalAccount records for STUDENT, TEACHER and PARENT.
- School administrators can issue/reset an individual code through `POST /api/v1/auth/portal/issue-code` using a valid school-admin bearer token. The raw code is returned once; only its bcrypt hash is stored.
- Portal users authenticate through `POST /api/v1/auth/portal/login` with `schoolSlug`, `role`, `identifier`, and `accessCode`.
- Five failed attempts trigger a 15-minute lock. Codes can be reset by issuing a new code; old code hashes are replaced.
- Portal login uses the configured platform session lifetime (default eight hours). Fine-grained portal resource permissions and account-to-student/guardian/teacher relationship enforcement remain required before production release.


## Verified portal identity linking (Build 1.1 work)
- Added school-scoped Teacher and Guardian records and a many-to-many StudentGuardian relationship (a guardian can be linked to multiple children).
- Portal accounts now carry an optional one-to-one foreign-key link to the actual Student, Teacher, or Guardian record.
- Admin code issuance now verifies the submitted Student admission number, Teacher employee number, or Parent guardian code against an active record in the same school. The display name is taken from that record, not trusted from the request.
- Added a forward SQL migration for these tables, constraints, and indexes. Existing portal accounts are not auto-linked; reissue codes after creating/matching the corresponding identity records.
- Still outstanding: CRUD/admin UI for teacher and guardian records, student-guardian linking workflows, portal-specific profile/data endpoints and authorization, full ERP modules, automated tests and production verification.


## Build 1.2 update
- Added a dedicated portal authentication guard with per-request account, linked-person, and school-status revalidation.
- Added role-isolated read-only endpoints for student overview, parent-linked children, and teacher profile.
- Student and parent views expose only their linked records, including recent attendance and manually managed fee invoices/payments.
- Not yet complete: teacher class allocations/rosters, homework, timetable, exams/results, notices, portal UI, and full automated/runtime test suite.


## Build 1.3 — academic portal foundation
- Added school-scoped subjects, teacher/class assignments, timetable entries, homework, exams, and exam-result data models with SQL migration.
- Student portal learning endpoint returns only the linked student's class timetable, homework, exams, and results.
- Teacher workspace returns only assigned classes, timetable, and authored homework.
- Teachers can publish homework only to a class explicitly assigned to them.
- Payment gateway remains excluded; fee collection and payment recording remain admin-managed.
- Validation note: ZIP integrity and source-level checks are run for this build; Prisma generation/database migration and full API compilation require dependencies and a configured PostgreSQL environment.

## Build 1.4 — academic administration APIs
- Added school-admin-only subject creation/listing, teacher-to-class assignment, timetable creation, exam creation/listing, and result entry/update APIs.
- Added tenant-scoped checks for all linked class/teacher/subject/student records, timetable overlap rejection, and result mark-range validation.
- These are API foundations; corresponding polished admin web screens, full attendance workflows, grading/report cards, and end-to-end runtime verification remain outstanding.
- No payment gateway was added; fee operations remain manually administered.

## Build 1.5 update
- Added protected school dashboard summary API (`GET /api/v1/dashboard/summary`).
- Summary is scoped to the authenticated school and reports academic counts, today's attendance count, and outstanding invoice metrics.
- Fee collection remains manual; no payment gateway is included.
- Frontend dashboard widgets and full Admin screens are still pending. Runtime/database verification is required before production use.

### Build 1.6 — Web admin dashboard connection
- [x] School admin login UI calls the API login endpoint.
- [x] Authenticated dashboard fetches and displays the school summary endpoint.
- [x] Refresh, sign-out, loading/error states, responsive cards and Urdu RTL toggle.
- [ ] Full admin management screens and end-to-end testing remain open.

### Build 1.8 — Student record lifecycle
- Added school-scoped `PUT /api/v1/students/:id` for school-admin/super-admin updates, including validation that any assigned class belongs to the same school.
- Added school-scoped `DELETE /api/v1/students/:id` as a soft deactivation (`isActive=false`) so invoices, attendance, guardian links and exam history are not destroyed.
- Student dashboard now supports editing existing student records and deactivating students, with confirmation and preserved history.
- Admission number uniqueness is enforced by the existing per-school database unique constraint; database errors still require friendly exception mapping.
- Validation performed for this package: JSON parse, source-level route/UI checks and ZIP integrity. Full TypeScript/Nest/Next compilation and database runtime tests remain unverified because dependencies and a configured PostgreSQL instance are not available here.

### Build 1.9 — Student data integrity and class assignment
- Active student listing now excludes soft-deactivated records, preventing them from reappearing after refresh; historical records remain retained in the database.
- Student create/update now trims text fields and translates per-school duplicate admission-number conflicts into a clear HTTP conflict response.
- Added non-empty validation for required admission number and first name, and bounded guardian field lengths.
- Student Admin form now loads the school's class list and supports assigning/changing/removing a student's class during create or edit.
- Validation: source assertions, package JSON parsing and ZIP integrity. Full TypeScript builds, Prisma/database tests and browser testing remain unverified because dependencies and PostgreSQL are not provisioned in this environment.

### Build 1.9 — Attendance administration UI (additional work)
- Connected the School Admin dashboard to the existing date-filtered attendance API.
- Added date selection/reload, existing attendance prefill, per-student Present/Absent/Late/Leave selection, and save actions.
- Saving posts one tenant-authenticated attendance upsert per selected student; this is not a transactional bulk operation, so if a network failure occurs some entries may already have saved and the admin should reload the date to reconcile.
- Full UI/browser/API database tests remain outstanding.

### Build 1.11 update
Fee invoices now expose a finance-role-protected, school-scoped receipt endpoint. The admin finance UI can fetch and print a receipt containing invoice, student, payment history, and outstanding balance. This is a printable browser receipt, not a certified fiscal/tax invoice integration. Full compile and runtime validation remain outstanding.

### Build 1.12 update
Teacher administration API endpoints are now present (list/create/update/soft-deactivate), scoped to the authenticated school and restricted to school_admin/super_admin. A dedicated teacher management web UI and full runtime tests remain outstanding.

### Build 1.13 update
Guardian management APIs now support create/list/update/deactivate/reactivate and linking/unlinking guardians to students. The API enforces school tenant boundaries and admin roles. Guardian management web UI, portal user journeys, and dependency-backed build/database validation remain outstanding.

### Build 1.14 — Super Admin tenant registry API
- Added Super Admin overview counts and tenant listing with student/teacher/membership counts.
- Added tenant creation with unique slug validation and initial TRIAL status, plus tenant lifecycle status updates.
- All routes require the `super_admin` role; school-admin users cannot access the platform registry.
- Adjusted staff JWT membership revalidation so a provisioned Super Admin can still reach the platform controls when their associated school is suspended, allowing reactivation operations.
- Important: this is an API foundation only. Super Admin web dashboard, first-school-admin invitation/provisioning, plan/subscription workflows, and platform-level admin bootstrap UI remain outstanding.
- Full compile, Prisma generation, PostgreSQL runtime, and browser tests remain unverified pending dependencies/database.


## Build 1.15 update
- Implemented role-aware Super Admin web dashboard using protected platform APIs.
- Added tenant registration and status management UI.
- First School Admin invitation/provisioning, subscription plans/billing, full compile and runtime validation remain outstanding.

## Build 1.16 update
- Added school-scoped administrator invitation records and SQL migration.
- Added Super Admin invitation issue/list/revoke endpoints.
- Added one-time invitation acceptance with a user-selected password and school-admin membership creation.
- Raw invitation token is returned once for private delivery; no email provider is configured yet.
- Full compilation and PostgreSQL runtime tests remain outstanding.


## Build 1.17 update
Super Admin subscription plan CRUD (create/list/update), manual school plan assignment with start/end dates, and subscription history endpoints are implemented. No online payment gateway is present. Full compile and PostgreSQL runtime validation remain pending.

## Build 1.18 update
- Added subscription expiry enforcement for school staff and portal login.
- Added Super Admin subscription alerts and manual expiry reconciliation endpoints.
- No automated scheduler, production database validation, or live deployment is configured yet.

## Build 1.19 update
- Added PostgreSQL trigger guards to reject cross-school foreign references across key academic, attendance, finance, homework, results, and portal identity tables.
- Added same-school validation for guardian/student links.
- The migration does not repair pre-existing invalid rows and requires the complete base schema to exist. The repository still lacks a complete initial migration for all core tables; inspect the target database and audit legacy references before applying.
- PostgreSQL execution, automated isolation tests, Prisma generation, API compilation, and production deployment remain unverified.

## Build 1.20 — tenant guard correction
- Corrected the database guard's school-root lookup (`schools.id`) so inserts/updates do not incorrectly query a nonexistent `schools.schoolId` column.
- Added immutable `schoolId` enforcement for tenant-owned rows to prevent moving linked records between schools and invalidating their ownership relationships.
- Added static regression checks and CI execution. PostgreSQL execution and full application builds remain unverified.

## Build 1.21 — migration preflight and chain audit
- Added a PostgreSQL preflight SQL script for the core tables required by the current incremental migrations.
- Added static checks for migration ordering, missing SQL files, Prisma table-map coverage, and the known partial-baseline limitation; CI runs these checks.
- This does not create the missing initial schema migration. A reviewed baseline must be established against the actual target database before production migration deployment.


## Build 1.22 mobile portal progress
- Flutter role-specific entry points added for Teacher, Student and Parent.
- Portal login is connected to the existing school-slug + role + identifier + individual access-code API.
- JWT is stored with Flutter Secure Storage; API calls include Bearer authorization.
- Student app reads profile, attendance, invoices, timetable, homework and results APIs.
- Parent app reads linked children, attendance and fee invoice data.
- Teacher app reads profile, assigned classes, timetable and homework, and can publish homework to an assigned class.
- English/Urdu language toggle and RTL layout are included.
- Mobile workflows still incomplete: teacher attendance and marks entry, student assignment submission, parent messaging/notifications, push notification registration, offline sync, and admin mobile app.
- Flutter SDK is not installed in this build environment; CI is configured to run format, analyze and widget tests, but those commands have not yet been executed locally.


Current development package: Build 1.50 working source. Super Admin platform control-plane APIs and web workflows have been expanded, but security hardening and production verification remain incomplete. Teacher, Student and Parent Flutter portal entry points are API-connected, with student homework submission and teacher feedback APIs added. They are not yet complete store-ready apps. See `docs/BUILD_1.24.md` for delivered scope and explicit validation gaps.

## Build 1.23 teacher mobile workflows
- Teacher class rosters and exams are exposed only for classes assigned to the authenticated teacher.
- Teacher attendance and marks entry are available in the Flutter portal and validated again by the API.
- Source-level regression checks pass; full Flutter/Node/PostgreSQL runtime validation remains pending.

## Build 1.24 update — Homework submissions
- Student mobile portal now supports written homework submission and revision before the due date.
- Teacher portal API supports viewing submissions for the teacher's own homework and saving feedback.
- `HomeworkSubmission` schema and migration added with tenant and ownership checks.
- Static workflow checks and CI job added. Full SDK/database runtime validation remains pending.


## Build 1.25 update — Teacher mobile homework review
Teacher mobile users can open their own homework submissions, view student responses and save feedback. The feature uses existing tenant- and teacher-ownership-checked APIs. See `docs/BUILD_1.25.md`. Parent-teacher messaging, push notifications, native app packaging and production baseline validation remain outstanding.


## Build 1.28 — Super Admin registry scale controls
- Added a paginated Super Admin school registry API with name/slug/email/phone search and school-status filtering.
- Existing unpaginated endpoint remains unchanged for current UI compatibility.
- Static regression checks and CI hook added; runtime/DB verification remains outstanding.

### Build 1.29 — Super Admin audit foundation
- Added a platform audit-log model and additive migration with actor/action/entity metadata and lookup indexes.
- Added a paginated Super Admin-only audit-log endpoint.
- School creation/status updates, admin invitation create/revoke, subscription plan create/update, expiry reconciliation, and subscription assignments now persist audit events atomically with their corresponding database mutations. The Super Admin web dashboard displays recent events and uses the paginated registry endpoint.
- This is not yet tamper-proof and does not cover every platform mutation; external log retention, export, remaining event coverage, and runtime security/database tests remain open.


### Build 1.30 — Manual SaaS subscription payment ledger
- Added a manual-only PKR payment ledger, unique receipt numbers, paginated school payment history, receipt-detail endpoint, aggregate totals, and a Super Admin billing UI with printable receipts. No online gateway was added.
- Payment recording is atomic with the platform audit event and validates that the selected subscription belongs to the requested school.
- Static regression suite added. Database execution, Prisma generation, full NestJS compilation, and printable browser receipt UI remain unverified.


## Build 1.31 — Super Admin plan management
- Added subscription plan catalog UI, create form, activate/deactivate controls, and per-school subscription assignment with date range.
- Existing API records plan creation/updates and subscription assignment in platform audit log.
- This remains static-validated only; production builds and database integration are pending.


## Build 1.32 — Super Admin invitation lifecycle hardening
- School Admin invitation listings now expose a derived lifecycle state: `PENDING`, `ACCEPTED`, `REVOKED`, or `EXPIRED`, without exposing invitation token hashes.
- Invitation acceptance now atomically claims the unexpired, non-revoked invitation before creating the user and school membership. Concurrent acceptance attempts cannot both succeed; transaction rollback releases the claim if account creation fails.
- Successful acceptance writes a platform audit event with the new administrator as actor.
- Added static invitation regression checks and wired both plan-management and invitation checks into CI.
- Important delivery limitation: no email provider is configured. The invite token remains a one-time response value for delivery through a trusted private channel; do not expose it in logs or public UI. Email delivery, end-to-end acceptance tests, PostgreSQL concurrency tests, and full builds remain outstanding.


## Build 1.33 — Super Admin module policy controls

- Added a fixed, reviewed catalog of shipped modules (students, teachers, parents, attendance, classes, timetable, homework, exams, fees, reports, messaging, and the three mobile apps).
- Added global platform settings and per-school overrides with enabled/visible flags. Effective settings combine global and school policy; a global disable cannot be re-enabled by a school override.
- Added reset-to-platform-default support for school overrides.
- All changes are written with Platform Audit Log events in the same database transaction.
- Added Super Admin-protected API endpoints for listing/updating global settings and listing/updating/resetting school overrides.
- Added additive migration `20261207090000_super_admin_module_controls`.
- Important limitation: these are policy-management APIs and effective-policy reads. The policy has **not yet been wired into every school API route, web navigation item, and Flutter screen**, so do not treat a disabled flag as an enforced access block until that enforcement integration and runtime tests are completed.
- This does not create or delete software features at runtime. New features and code changes remain versioned releases.


### Build 1.34 — Super Admin analytics and audit export
- Expanded the Super Admin overview API with platform account totals, subscription status counts, manually recorded PKR collections, and recent audit activity.
- Added a Super Admin-only, filtered, date-bounded CSV audit export (maximum 10,000 rows) with CSV quoting and spreadsheet-formula injection mitigation.
- Added 13 source-level regression checks and CI execution.
- This does not resolve the missing reviewed initial database baseline or complete Super Admin controls; see `docs/BUILD_1.34_SUPER_ADMIN_ANALYTICS_AUDIT_EXPORT.md`.


## Database connectivity — Build 1.51
Supabase/Prisma URL separation and operator setup documentation are included. Live connectivity, migration execution and restore validation remain pending; do not treat the hosted database as provisioned until those checks pass.


## Build 1.61 — Login Security Monitoring
Authentication event audit and Super Admin monitoring UI/API are now included. No production claim: TypeScript/Next build and Prisma generation require installed dependencies; live Supabase testing, proxy trust/rate-limit configuration, and attack simulation remain open.


## Build 1.65 — HR, payroll and double-entry accounting (2026-12-08)
- Added school-scoped employee records with employee number uniqueness, department/designation, employment type, joining date, active state and base salary.
- Added monthly payroll runs with one employee line per run, decimal-safe salary totals, draft/finalized lifecycle, manual payment recording, duplicate-payment protection and platform audit events.
- Added a school chart of accounts, immutable posted journal entries, account ledgers and a trial balance. Journal posting requires balanced non-zero debits and credits; database migration adds same-school relationship triggers, amount checks and deferred transaction-level journal-balance checks. Corrections are made using a reversing journal entry rather than editing posted history.
- Added School Admin interfaces for employee registration, payroll preparation/finalization/manual cash payment, chart of accounts, journal posting, ledger views and trial balance.
- Added Super Admin module controls and server-side module enforcement for HR/payroll and accounting, plus static regression checks.
- GitHub Actions run 48056769372 passed all three jobs (admin regression checks, Next.js build and NestJS build/Prisma Client generation) for commit 102381512fa5e5abaa0c7ba8204eedaa14a7820f. A subsequent SQL-only change added deferred journal-balance constraints; the next CI run is required to verify the exact latest revision.
- No real PostgreSQL database migration or DB-backed integration test has been run. Do not apply this migration to a live database without a backup and reviewed migration/rollback plan. No payment gateway was added; payroll and accounting cash entries are recorded manually.
- Remaining Admin work includes full homework administration/grading, generated report cards/transcripts and advanced academic/financial reports, plus real PostgreSQL migration and API E2E validation. Teacher, Student and Parent mobile apps remain subsequent phases.


## Build 1.66 — Homework administration and School Reports (2026-12-08)
- Added School Admin homework creation, class/assigned-teacher validation, due dates, total marks, archive/reactivate controls, submission review and numeric grading with feedback.
- Student portals no longer show archived assignments or accept submissions for them. Student resubmission clears any previous grade and feedback. Teacher grading can record marks, and marks cannot exceed the assignment maximum.
- Added student report cards combining exam marks, attendance, assigned/submitted/graded homework and fee invoicing/payment balances. Added class exam result rankings (including students not yet graded) and spreadsheet-safe CSV export.
- Added Admissions to the Super Admin module catalog and enforced its module policy on admission API routes.
- HR employee register now supports edit, deactivate/reactivate and payroll payments by cash, bank transfer, cheque or other manual method with optional reference. Payroll finalization and payment recording use atomic conditional updates to prevent duplicate concurrent processing.
- Accounting SQL includes same-school ownership immutability, balanced journal constraints, and immutable posted entries. No online payment gateway or paid notification provider was added.
- GitHub Actions run 48059573363 passed admin regressions, Next.js web build, and NestJS API/Prisma Client build for commit fb50655dede2dd51925fd063e1598db89de6729b. Migration-chain and tenant-guard static checks are included in the regression job.
- Important limitation: migrations have not been applied to a live PostgreSQL database; there has been no DB-backed integration/E2E test or production deployment. These are release blockers, not completed work. Transport student/parent/driver app views and the Teacher, Student and Parent app phases remain subsequent work.


## Build 1.67 — School announcements and portal audience feed (2026-12-08)
- Added School Admin announcement composer with title, message, optional expiry and audience targeting: all portal users, students, teachers, parents, or one class.
- Added publish/unpublish controls and audit events. Class-targeted notices validate that the class belongs to the same school; class history is protected from accidental class deletion.
- Added a portal feed endpoint for Teacher, Student and Parent accounts. Class-targeted announcements are visible only to teachers assigned to that class, students enrolled in it, and parents linked to children in it. Expired/unpublished notices are excluded.
- Super Admin can enable/disable the School Announcements module. The module policy is enforced for both School Admin APIs and portal feed access.
- This is an in-app feed only. No SMS, WhatsApp, email delivery, paid push provider or external notification service is used. Flutter app screens still need to consume the feed in their respective app phases.
- GitHub Actions run 48061646380 passed admin regressions, Next.js build, and NestJS API/Prisma Client build for commit 7ed7ec3af7456c29dba3a65799d4cdc582541b93.
- PostgreSQL migrations remain unexecuted against a real database. Database-backed integration/E2E tests, backup/restore verification and production deployment are still required before onboarding schools.


## Build 1.68 — Student App offline learning and transport views (2026-12-08)
- Student portal data now uses encrypted, account-scoped local caching with a seven-day fallback window. Cached profile, overview, learning, notification and announcement data remain available during network loss; refresh/reopen retries synchronization.
- Student homework text responses can be securely queued while offline and submitted on the next refresh/reopen after connectivity returns. Account switching clears the previous account's cache and queue; sign-out removes the active session while preserving same-account pending work.
- Student exam results now show subject/date/percentage; homework shows due date, total marks, awarded marks and teacher feedback; fee invoices show payments and outstanding balance.
- Added in-app School Announcements to the mobile portal feed. Added Student and Parent transport cards showing assigned route, vehicle, driver contact, pickup point and monthly fee.
- Teacher mobile homework review now supports numeric grading in addition to feedback.
- Added Flutter CI (Flutter 3.24.5): dependency resolution, `flutter analyze` and `flutter test`. GitHub Actions run 48063998974 passed all four jobs: Admin Regression, Next.js build, NestJS/Prisma build and Flutter analysis/tests. The mobile test suite reports four passing tests.
- Remaining app work: Parent app still needs its own timetable, homework and results views; Teacher offline attendance capture/sync and role-specific mobile end-to-end verification remain to be audited. Signed Android/iOS builds, store configuration and live-backend testing are not complete.


## Build 1.69 — Parent learning views and Teacher notifications/offline attendance (2026-12-08)
- Parent portal API now returns each linked child's timetable, active homework, homework submissions/grades/feedback, exam results, attendance, fee payments and transport assignment. Parent UI displays these per child alongside teacher messaging, notifications and announcements. Child data remains scoped through the parent's guardian links and school.
- Teacher attendance can now be captured using a cached class roster while offline. Records are encrypted locally, deduplicated by student/date and synced on the next refresh/reopen. Pending counts and sync status are visible.
- Teacher portal now receives in-app notifications when students submit homework. Students and linked parents receive in-app notifications when homework is graded; teachers can read/mark notifications. Notification records can exist without a fee invoice, while fee-linked notifications retain their invoice relation.
- No SMS, WhatsApp, email delivery or paid push provider was added.
- GitHub Actions run 48065698028 passed all four jobs: admin regressions, Next.js build, NestJS/Prisma build and Flutter analysis/tests.
- These are source/CI verified workflows only. Live PostgreSQL migration execution, DB-backed integration/E2E, multi-device offline conflict tests, signed Android/iOS builds and store release configuration remain outstanding.


## Build 1.70 — HR/payroll, accounting and homework administration (2026-12-08)
- School Admin HR & Payroll includes employee registration, payroll draft generation, finalization and manually recorded salary payments. Payroll uses decimal-safe cents calculations, unique employee-per-run constraints, audited finalization/payment events and atomic duplicate-payment protection.
- Accounting includes school-specific chart of accounts, balanced double-entry journals, account ledgers and trial balance. Posted journals are immutable; database deferred constraints verify non-zero equal debit/credit totals at transaction commit. Corrections require a reversing entry.
- Homework administration includes class/teacher assignment, due dates, configurable total marks, active/archive lifecycle, submission review and numeric grading with feedback. Teacher portal grading can record marks; student portal excludes archived work; report cards include graded homework results. Database constraints prevent scores exceeding the assignment total.
- Existing student report-card and class-exam ranking/CSV reporting workflows remain in the School Admin Reports module.
- New regression coverage was added for HR/payroll, accounting and homework administration. GitHub Actions run 48075875209 confirmed Next.js web build and NestJS/Prisma Client generation/build succeeded; the first admin-regression attempt failed only because the new test expected handler names from an intermediate duplicate UI, which was removed in favour of the existing form-based UI and the test expectation corrected. Run 48075966921 is queued to verify the corrected suite and latest code.
- No real PostgreSQL migrations have been applied and no DB-backed integration/E2E tests have run. Payroll/accounting records remain manual; no online payment gateway or paid external notification service was added.
- Admin release blockers remain: run the complete latest CI suite, execute migrations against a disposable PostgreSQL database, add DB-backed integration/E2E coverage, and finish any remaining academic/financial workflow audit before production release.


## Build 1.71 — Employee attendance and leave administration (2026-12-08)
- HR now includes employee daily attendance with Present, Absent, Late, Leave and Half Day statuses, optional check-in/check-out times, one attendance record per employee per date and audit events.
- Leave management includes Casual, Sick, Annual, Maternity, Paternity, Unpaid and Other request types, date-range validation, overlapping-request prevention, approval/rejection, review notes and audit history.
- Employee attendance and leave records are school-scoped in the API and database; foreign tenant employee references are rejected by database triggers. Leave review and creation use serializable transactions with conflict handling.
- School Admin dashboard now loads attendance and leave lists and supports marking attendance and reviewing leave requests.
- Regression suite added for HR attendance and leave. Full CI for this latest revision is pending; prior revision 48076090582 passed admin regressions, web build, API/Prisma build, Flutter tests and Android debug build. Its iOS debug build was still running at last check.
- No production PostgreSQL migration was applied; migration runtime and DB-backed integration tests remain release blockers.


## Repository audit — 2026-12-08

### Inventory on `edumaster-admin-upgrade`
- 452 tracked paths in the recursive Git tree at the time of audit.
- 21 NestJS API module directories.
- 51 Prisma data models and 33 SQL migration folders.
- 53 Python static regression scripts, plus the shell runner.
- Separate Flutter entry points and native build schemes/flavors for Teacher, Student and Parent.

### Current delivery assessment
- Super Admin: broad control-plane workflows are implemented in API and web source; still needs role-by-role runtime/E2E verification, operational monitoring validation and security review.
- School Admin: major academic, admission, fee, homework, library, transport, HR/payroll, accounting, announcement and reporting workflows are present in source. Remaining work is integration verification, edge cases, permissions and usability hardening.
- Teacher / Student / Parent: core role portals and APIs exist, including code-based login, learning, attendance, homework, messaging, announcements and notifications. Remaining work includes attachments/material downloads, profile/settings completeness, offline recovery UX and comprehensive real-device E2E.
- Backend / database: Prisma schema and migration files are extensive, but the full chain has not been applied to a disposable PostgreSQL database in this workspace. This is a release blocker; never apply unverified migrations to a live database.
- Delivery / infrastructure: Docker, Caddy, environment templates and backup/restore helpers exist. The repository has no connected production domain, server, database credentials, app-signing credentials or store accounts.

### Repository governance issue
The GitHub default branch is `main`, while the full source implementation and active CI work are on `edumaster-admin-upgrade`. At audit time, the development branch was 340 commits ahead of `main` and no pull request connected them. The default branch therefore does not yet represent the current source snapshot. Promote the tested branch through a reviewed pull request after all CI gates pass; do not silently deploy from the archive-only default branch.

### Release recommendation
Do not call this 100% complete or production-ready yet. First achieve a green full CI run; then validate migrations and tenant isolation on disposable PostgreSQL; add API integration/E2E tests; finish offline/file workflows; run security, backup/restore and load checks; and finally prepare signed mobile releases and owner-controlled production configuration.


## Build 1.65 — Render deployment preparation (2026-12-08)
- Added a Render Blueprint for separate free-plan API and web Docker services in Singapore; it reuses the existing Neon PostgreSQL database and does not provision a second database.
- Configured the API health check at `/api/v1/health`, matching the NestJS global API prefix and health controller.
- Kept database URLs, web origin, public API URL and MFA encryption key as manual environment values; JWT secret is generated by Render. MFA key must be 64 hexadecimal characters, so it must not be generated as an arbitrary alphanumeric value.
- Render Blueprint planning is currently blocked by the account response `need_payment_info` for both free web services. No Render services were created and no deployment was applied.
- Latest CI for the Blueprint fix: API build, web build, Prisma migration job, mobile tests and admin regression job passed; Android and iOS debug build jobs were still running/queued at the last check. Do not mark the latest commit fully green until both finish.
- Pull request #1 remains open and unmerged. No production database migration or live tenant-isolation E2E test has been performed.
