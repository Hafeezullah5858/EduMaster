# EduMaster ERP — Commercial SaaS Build

Bilingual English/Urdu school and college management platform, designed as a multi-tenant SaaS product.

## Current delivery status

The active development source is on the `edumaster-admin-upgrade` branch. It is a substantially expanded multi-tenant ERP implementation, but it is **not yet certified for production or live school onboarding**.

### Implemented source scope
- Super Admin control plane: school registry, plans/subscriptions, manually recorded subscription payments, invitations, platform/school module controls, user administration, MFA, session revocation, audit exports, operational alerts, support, announcements, settings and health checks.
- School Admin workflows: admissions and approval, students, teachers, guardians and guardian links, classes, subjects, teacher assignments, timetable, exams/results, attendance, fee vouchers and manual payments, homework/grading, library circulation, transport, HR attendance/leave/payroll, accounting journals, school announcements and reports.
- Teacher, Student and Parent portals: individual school-issued access-code login, role-scoped profiles and workflows, homework submission/review, results, attendance, linked-child views, parent-teacher messaging, announcements and in-app notifications.
- In-app notification delivery uses the application/database only. No SMS, WhatsApp, paid push service or payment gateway is part of the agreed scope; fee payments and SaaS subscription payments are recorded manually by authorized administrators.
- Flutter has separate Teacher, Student and Parent Android flavors and iOS schemes, with English/Urdu support. Limited offline queues exist for student homework and teacher attendance.
- PostgreSQL/Prisma schema and additive migrations, tenant-scope guard migrations, backup/restore scripts, deployment templates and static regression checks are included.

### Repository verification snapshot
- 21 API module directories, 51 Prisma models, 33 migration folders and 53 Python static regression scripts are present on the development branch.
- GitHub Actions has completed successful Next.js and NestJS builds, Flutter analysis/tests, and Android/iOS **debug / unsigned** build jobs on recent revisions. The complete static regression job is being repaired and must pass on the latest commit before this snapshot can be treated as verified.
- Build success and source-level checks do not prove live PostgreSQL migration correctness, tenant isolation under real database execution, complete end-to-end workflows, or production readiness.

### Outstanding release gates
- Run the full static suite cleanly, then add/complete API integration and end-to-end tests against a disposable PostgreSQL database.
- Execute and verify the entire migration chain from an empty database and a representative upgrade database; review tenant constraints and add PostgreSQL Row-Level Security where appropriate.
- Finish student file/attachment submission and learning-material downloads; improve offline retry, conflict resolution and manual recovery.
- Complete mobile UI/accessibility/device testing, confirm final app identifiers and branding, and create signed release builds with the owner's store credentials.
- Run dependency/vulnerability scanning, privacy and legal review, backup/restore drills, load testing, monitoring and an independent security review.
- Configure the owner's production domain, hosting/database account and secrets. No live server, domain, production database or production credentials are connected by this repository.

Do not onboard paying schools or describe this build as production-ready until the release gates above pass.
## Stack
- Web: Next.js 14 / React
- API: NestJS / TypeScript
- Database: PostgreSQL 16 / Prisma
- Mobile: Flutter
- Auth: JWT access tokens + bcrypt password hashing

## Local setup
1. Install Node.js 20+, Docker, and Flutter stable.
2. Copy `apps/api/.env.example` to `apps/api/.env` and set strong secrets.
3. Start PostgreSQL: `docker compose up -d db`
4. API:
   ```bash
   cd apps/api
   npm install
   npx prisma generate
   npx prisma migrate dev --name init
   npm run start:dev
   ```
5. Web:
   ```bash
   cd apps/web
   npm install
   npm run dev
   ```
6. Mobile:
   ```bash
   cd apps/mobile
   flutter pub get
   flutter run
   ```

API base URL: `http://localhost:4000/api/v1`

## Current API routes
- `GET /health` — service health
- `POST /auth/register-school`, `POST /auth/login` — account access
- `GET /students`, `POST /students`, `GET /students/:id` — student records (JWT required)
- `GET /classes`, `POST /classes` — class records (JWT required; creation administrator-only)
- `GET /attendance?date=YYYY-MM-DD`, `POST /attendance` — attendance (JWT required)
- `GET /fees/invoices`, `POST /fees/invoices`, `POST /fees/invoices/:id/payments` — fees (JWT required)
Health: `GET /api/v1/health`

## Security notes
- Set `JWT_ACCESS_SECRET` to a randomly generated secret of at least 32 characters.
- Never use sample credentials or default secrets in production.
- Enforce HTTPS, database backups, restore drills, rate limiting, audit logging, MFA for super-admins, and tenant-isolation tests before launch.
- Payment credentials must be supplied by the merchant account owner and stored only as deployment secrets.


## Production infrastructure preparation
- Production Dockerfiles for the API and web application.
- Private-network production Compose topology with PostgreSQL, API, web and Caddy HTTPS reverse proxy.
- Production environment template, CI build workflow, and database backup/restore scripts.
- See `docs/PRODUCTION_DEPLOYMENT.md` for the VPS, DNS, TLS, database, backup and release runbook.
- These additions prepare deployment infrastructure; they do not mean the ERP features are complete or that a live server/domain has been provisioned. The initial Prisma migration and full product/test scope remain release blockers.

### Portal access-code endpoints

- `POST /api/v1/auth/portal/login` — body: `{ "schoolSlug": "campus-slug", "role": "STUDENT|TEACHER|PARENT", "identifier": "school-issued-id", "accessCode": "one-time-issued-code" }`.
- `POST /api/v1/auth/portal/issue-code` — school-admin bearer token required; body: `{ "role": "STUDENT|TEACHER|PARENT", "identifier": "school-issued-id", "displayName": "Account holder" }`. The generated code is shown once; distribute it securely and do not store it in screenshots or chat.


## Build 1.0 security hardening

- Staff/admin API tokens are checked against a current active school membership and active user record on every guarded request.
- School suspension/cancellation blocks staff API access.
- Portal login tokens (`portal: true`) are rejected by the staff/admin API guard to prevent student/teacher/parent identities from inheriting administrative endpoints.
- School administrators can revoke an individual portal code using `POST /api/v1/auth/portal/revoke-code` with `{ "role": "STUDENT|TEACHER|PARENT", "identifier": "..." }`.
- Code issuance and revocation are restricted to authenticated `school_admin` / `super_admin` memberships for the token's school.

This remains a development build. Portal accounts are not yet linked to student/teacher/parent records and dedicated read-only portal APIs/UI are still required before production use.


### Portal account issuance (Build 1.1)
School admins issue portal codes only for existing active records in their own school:
- `STUDENT`: `identifier` must match the student's `admissionNo`.
- `TEACHER`: `identifier` must match the teacher's `employeeNo`.
- `PARENT`: `identifier` must match the guardian's `guardianCode`.
The API derives the display name from the verified record. The generated access code is returned once; store/deliver it securely. Parent/guardian records can be associated with multiple students through `StudentGuardian`.


## Portal API (Build 1.2)

Portal access tokens use a dedicated `PortalAuthGuard` and cannot access staff/admin endpoints. Each request revalidates the portal account, linked record, and school status.

- `GET /api/v1/portal/me` — current portal identity
- `GET /api/v1/portal/student/overview` — own student profile, recent attendance, and fee invoices/payments
- `GET /api/v1/portal/parent/children` — linked children, recent attendance, and fee invoices/payments
- `GET /api/v1/portal/teacher/profile` — own teacher profile

All endpoints require `Authorization: Bearer <portal access token>`. These are read-only endpoints; teacher class rosters, homework, timetable, exam and marks workflows remain to be implemented.


## Build 1.3 — academic portal foundation
- Added school-scoped subjects, teacher/class assignments, timetable entries, homework, exams, and exam-result data models with SQL migration.
- Student portal learning endpoint returns only the linked student's class timetable, homework, exams, and results.
- Teacher workspace returns only assigned classes, timetable, and authored homework.
- Teachers can publish homework only to a class explicitly assigned to them.
- Payment gateway remains excluded; fee collection and payment recording remain admin-managed.
- Validation note: ZIP integrity and source-level checks are run for this build; Prisma generation/database migration and full API compilation require dependencies and a configured PostgreSQL environment.


## Academic portal API (Build 1.3)
- `GET /api/v1/portal/student/learning` — linked student's timetable, homework, exams and published results.
- `GET /api/v1/portal/teacher/workspace` — teacher's assigned classes, timetable and homework.
- `POST /api/v1/portal/teacher/homework` — publish homework to an assigned class (`classId`, `title`, `instructions`, optional ISO `dueDate`).
- All routes require the relevant portal access token. Teacher homework publication verifies the class assignment before writing.

## Academic administration API (Build 1.4)
All routes below require a staff/admin bearer token and are scoped to the authenticated school. Write operations require `school_admin` or `super_admin`.

- `GET /api/v1/academic-admin/subjects` and `POST /api/v1/academic-admin/subjects` (`name`, `code`)
- `POST /api/v1/academic-admin/teacher-assignments` (`classId`, `teacherId`, optional `isClassLead`)
- `POST /api/v1/academic-admin/timetable` (`classId`, `subjectId`, `teacherId`, `dayOfWeek` 0–6, `startsAt`, `endsAt`, optional `room`)
- `GET /api/v1/academic-admin/exams` and `POST /api/v1/academic-admin/exams` (`classId`, `subjectId`, `title`, `examDate`, `totalMarks`)
- `POST /api/v1/academic-admin/results` (`examId`, `studentId`, `obtainedMarks`, optional `remarks`)

The API checks that related classes, subjects, teachers and students belong to the same school; teachers must be assigned to a class before timetable allocation; class/teacher timetable overlaps are rejected; result marks cannot exceed the exam maximum. Fee collection remains manual; no payment gateway is included.

## Build 1.5 — School dashboard summary

A protected `GET /api/v1/dashboard/summary` endpoint is available to school administrators. It returns school-scoped counts for students, teachers, classes, guardians, subjects, exams, homework and today's attendance, plus unpaid/overdue invoice counts and the outstanding invoice amount. Fee handling remains manual (`collectionMode: MANUAL_ADMIN`); no payment gateway is integrated. The endpoint requires a valid staff JWT and a school-admin role with a school context.

## Build 1.6 — connected school-admin dashboard
- Replaced the marketing-only landing screen with an actual school-admin email/password sign-in form that calls `POST /api/v1/auth/login`.
- After authentication, the web app calls the protected `GET /api/v1/dashboard/summary` endpoint with the returned bearer token and displays school-scoped counts and manually managed outstanding fees.
- Added dashboard refresh and sign-out controls, loading/error states, responsive layout, and English/Urdu text with RTL direction.
- Configure `NEXT_PUBLIC_API_URL` at web build/runtime to point to the deployed API base URL. The default is `http://localhost:4000/api/v1` for development only; production must set the real HTTPS API URL.
- This is the first connected admin dashboard slice, not a complete admin portal. Student/teacher CRUD screens, admissions, fee workflows, attendance UI, academic management UI, Super Admin portal and mobile app workflows remain outstanding. No payment gateway is included.

### Student record management
School administrators can create, update, list and view students. Deactivation is a soft operation (`DELETE /api/v1/students/:id`) that preserves historical attendance, fee, guardian and exam records. Updating or deactivating records requires a school-admin or super-admin membership token.

### Build 1.9 notes
Student administration now filters inactive records from the active list, handles duplicate admission numbers cleanly, normalizes submitted names, validates required fields, and supports school-class assignment from the Admin form. This is an incremental development build; full compilation and database-backed verification are still required.

### Build 1.11 — Fee receipts
Authorized finance users can print a receipt from each invoice. Receipt data is retrieved through a school-scoped API and includes recorded manual payments and the remaining balance. Online payment gateway integration remains out of scope.

### Build 1.13
Adds Guardian/Parent management APIs with school-scoped CRUD, activation controls, and student relationship linking. See `docs/BUILD_1.13.md` for endpoints and validation limitations.

### Build 1.14 — Super Admin tenant registry API
The API now exposes role-protected platform endpoints for school counts, tenant listing, tenant creation, and school lifecycle status changes. See `docs/BUILD_1.14.md` for routes, security notes, validation limits, and outstanding onboarding requirements. This does not yet constitute the complete Super Admin portal or a production-ready SaaS onboarding flow.


## Build 1.15
Super Admin web workspace now supports platform overview, school tenant registration, tenant counts, and lifecycle status changes. First School Admin provisioning/invitation remains outstanding. See `docs/BUILD_1.15.md`.

## Build 1.16
Build 1.16 adds secure, school-scoped first-administrator invitations. Invitations expire after 48 hours, store only a token hash, can be revoked, and are single-use. The invitee chooses a password during acceptance. See `docs/BUILD_1.16.md` and apply the included Prisma SQL migration before use. Email delivery still requires configuring a trusted provider.


Latest source increment: Build 1.17 adds Super Admin subscription plan and manual school subscription controls. See `docs/BUILD_1.17.md`.

### Subscription lifecycle (Build 1.18)
Super Admin can review subscription risks through `GET /api/v1/super-admin/subscription-alerts?withinDays=30` and reconcile expired subscription statuses with `POST /api/v1/super-admin/subscriptions/sync-expiry`. School staff and portal access are denied for expired, future-starting, past-due, or cancelled latest subscriptions. Super Admin access remains available for billing administration. Schools without a subscription remain accessible for legacy trial compatibility and are reported separately for manual plan assignment. There is no background scheduler configured in this build.

### Database tenant integrity (Build 1.19)
PostgreSQL trigger guards now reject cross-school references for key student, class, teacher, attendance, invoice, timetable, homework, exam/result and portal-account relationships. Guardian/student linking is also checked at the database layer. Audit existing records before applying the migration to a populated database; trigger creation does not repair legacy data. This is not a substitute for the still-required complete base migration, automated isolation testing, and production security review.

### Tenant guard hardening (Build 1.20)
Build 1.20 fixes the root-school lookup in the Build 1.19 trigger helper and prevents `schoolId` reassignment on tenant-owned records. Run `npm run test:tenant-guards` from `apps/api` for static regression checks. The forward migration must be reviewed against the target database and applied only after backup and a legacy-data tenant audit; PostgreSQL execution has not yet been verified in this environment.


## Mobile portal applications (Build 1.23)

The Flutter workspace now contains role-specific Teacher, Student and Parent app entry points backed by the existing portal API. Run `flutter run -t lib/main_teacher.dart`, `flutter run -t lib/main_student.dart`, or `flutter run -t lib/main_parent.dart`. Set the API URL with `--dart-define=API_BASE_URL=https://your-api-domain/api/v1`. The default Android emulator URL is `http://10.0.2.2:4000/api/v1`; change it for iOS simulators and physical devices. These are shared-codebase app targets; platform bundle identifiers, signing, store artwork, and release builds still need deployment configuration.


## Current release status

Development package Build 1.25 adds a teacher mobile homework-review and feedback interface on top of the student submission APIs and role-based mobile portals. It is not yet production-ready: see `docs/BUILD_1.24.md` for delivered scope and validation gaps.


### Build 1.24 — Homework submissions
Students can submit written homework responses in the mobile portal, and teachers can review submissions and return feedback through tenant-scoped APIs. See `docs/BUILD_1.24.md`.


### Build 1.25 — Teacher homework review
Teachers can review student responses and add feedback directly in the Teacher mobile portal. See `docs/BUILD_1.25.md` for validation and remaining blockers.


## Build 1.26
Parent/teacher messaging API and tenant/relationship authorization have been added. See `docs/BUILD_1.26.md` for endpoint details and validation limitations.


Super Admin school registry also exposes `GET /api/v1/super-admin/schools/manage?page=1&pageSize=25&search=...&status=ACTIVE` for paginated filtering.


## Build 1.31 — Super Admin subscription plans
The Super Admin portal now includes subscription plan creation, activation/deactivation, and per-school subscription assignment with start/end dates. Existing subscriptions are retained when a plan is deactivated. SaaS payment collection remains manual only; no payment gateway is integrated. See `docs/BUILD_1.31_SUPER_ADMIN_PLAN_MANAGEMENT.md`.


## Managed Supabase PostgreSQL deployment (Build 1.51)
- Use `.env.supabase.example` as the starting template; never commit the real env file.
- Use `docker-compose.supabase.yml` to deploy without creating a second PostgreSQL container.
- Runtime API connections use Supabase Session Pooler (port 5432) for broad IPv4 compatibility; Prisma CLI migrations use `DIRECT_URL`.
- Run the one-shot migration profile manually only after verifying the target is fresh (or completing the existing-database reconciliation runbook) and taking a provider backup. The API does not auto-migrate on every restart in this deployment mode.
- See `docs/BUILD_1.51_SUPABASE_CONNECTION.md`.

## Build 1.52 — School Admin scope hardening
See `docs/BUILD_1.52_SCHOOL_ADMIN_SCOPE_HARDENING.md` for API authorization changes and verification limits. Run `./scripts/tests/run-static-suite.sh` for the static regression suite.

## Build 1.53 — Academic timetable read API
School-scoped administrators can now retrieve timetable entries with optional class and weekday filters. Subject and exam catalog reads are administrator-only and reject missing school context. See `docs/BUILD_1.53_ACADEMIC_TIMETABLE_READ_API.md`; run `./scripts/tests/run-static-suite.sh` for static checks.

## Build 1.56 milestone — Admissions
- Added school-scoped admission applications with pending/approved/rejected lifecycle.
- Approval atomically creates a student and closes the application; duplicate or concurrent review is rejected.
- See `docs/BUILD_1.56_ADMISSIONS_WORKFLOW.md` for scope and verification limits.

## Build 1.59 — verified database backup operations
- `scripts/backup-postgres.sh` creates a PostgreSQL custom-format dump, verifies the archive catalog, writes SHA-256 and JSON manifest files, prevents overlapping runs, records machine-readable status, and applies configurable local retention.
- Optional off-site copy is supported through an rclone **crypt** remote; configure it only on the deployment host and keep credentials outside this ZIP.
- `scripts/restore-postgres.sh` verifies the checksum and requires explicit confirmation before restoring to a separately prepared empty recovery database.
- `deploy/cron/edumaster-daily-backup.cron` is an installation template, not an already-running scheduler. See `docs/BUILD_1.59_BACKUP_AUTOMATION.md`.
- The archive and restore flow passed a mocked local harness and static regression checks. A real PostgreSQL backup/restore drill and off-site storage verification are still required.


## Build 1.64 — in-app fee notifications
Fee voucher and payment status updates are stored in the database and displayed through the student/parent portal notification API. SMS, WhatsApp, email messaging, paid notification providers, Firebase push delivery, and online payment gateways are not used. See `docs/BUILD_1.64_IN_APP_FEE_NOTIFICATIONS.md`.


## Build 1.65 — HR, payroll and accounting
The School Admin portal now includes employee records, monthly payroll preparation/finalization and manual salary-payment recording, plus a chart of accounts, balanced double-entry journal posting, account ledgers and trial balance. Posted journals are immutable and corrections require a reversing entry. These modules are school-scoped and controlled by Super Admin module policies. No payment gateway is used. See `docs/IMPLEMENTATION_STATUS.md` for build verification and outstanding production blockers.

**Release status:** this remains an upgrade branch, not a live production deployment. Real PostgreSQL migration execution, database-backed integration/E2E tests, remaining Admin reporting/homework workflows, and the later mobile-app phases are still required.


## Build 1.66 — Homework, reports and admin completion work
School Admin now has homework assignment management and grading, individual student report cards, class exam rankings and CSV exports. The HR module supports employee lifecycle management and manual payroll payment methods; Accounting includes double-entry journals and trial balances. Admissions is also covered by Super Admin module controls. See `docs/IMPLEMENTATION_STATUS.md` for CI verification and the remaining database/deployment blockers.

**Production status:** this feature branch is not yet a live release. PostgreSQL migrations still require a backed-up target database and runtime verification; database integration/E2E testing and the later Teacher, Student and Parent app work remain outstanding.


## Build 1.67 — School announcements
School Admin can publish in-app announcements to all portal users, selected roles or a specific class, with expiry and publish/unpublish controls. Teacher, Student and Parent portal APIs receive only announcements relevant to their assigned classes or linked children. No SMS, WhatsApp or paid external notification service is used. The Flutter screens will consume this feed during their app implementation phases. See `docs/IMPLEMENTATION_STATUS.md` for verification and release blockers.


## Build 1.68 — Student App offline-first workflows
Student mobile now includes encrypted seven-day offline data cache, a queued homework submission flow that syncs on the next refresh/reopen, detailed exam/homework/fee information, school announcements and assigned transport details. Parent transport details and Teacher numeric homework grading are also surfaced. Flutter analysis and widget tests are now part of CI. See `docs/IMPLEMENTATION_STATUS.md` for exact verification and remaining Parent/Teacher app and production release work.


## Build 1.69 — Parent and Teacher app workflows
Parent mobile now displays each linked child's timetable, homework/submission/grading status, exam results, attendance, fees and transport details, while retaining teacher messaging, notifications and announcements. Teacher mobile now supports offline attendance queue/sync and in-app notifications for homework submission/grading. No external paid notification provider is used. Flutter analysis/tests and API/web builds passed in CI; see `docs/IMPLEMENTATION_STATUS.md` for remaining production release blockers.


## Build 1.70 — HR, payroll, accounting and homework administration
School Admin now has employee and payroll management, manual salary payment recording, double-entry accounting with account ledgers and trial balance, plus homework assignment creation, submission review, numeric grading and archive controls. Posted journals are immutable and homework grades are constrained to assignment totals. See `docs/IMPLEMENTATION_STATUS.md` for verification status and remaining release blockers.

**Verification note:** the latest API and Next.js builds passed on the upgrade branch. The corrected full regression suite is queued for re-run. Real PostgreSQL migration execution and DB-backed integration/E2E verification remain outstanding.


## Build 1.71 — HR attendance and leave management
HR now also supports daily employee attendance, check-in/check-out records, leave requests, overlapping leave protection, and admin approval/rejection with audit history. See `docs/IMPLEMENTATION_STATUS.md` for CI and database verification status.
