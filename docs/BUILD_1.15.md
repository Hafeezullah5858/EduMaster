# EduMaster Build 1.15 — Super Admin web workspace

## Added
- Role-aware login routing: users with the `super_admin` role are sent to the platform dashboard; school administrators continue to use the school dashboard.
- Super Admin dashboard reads the platform overview and tenant registry from the existing protected API.
- Tenant onboarding form creates a new school in `TRIAL` status with validated slug, contact email/phone, and selected locale.
- Tenant registry displays student, teacher, and membership counts.
- Super Admin can change a school's lifecycle status among Trial, Active, Suspended, and Cancelled.
- English and Urdu labels are available for the primary dashboard and onboarding workflow.
- School Admin dashboard and manual fee collection flow remain separate. No payment gateway was added.

## Security / limitations
- The UI does not grant roles. All privileged operations remain protected by the existing server-side `super_admin` authorization checks.
- A school tenant can be registered, but the first School Admin invitation/provisioning workflow is not included yet.
- Super Admin account provisioning still requires a trusted operator process.

## Validation
- Package JSON files parse successfully.
- Source assertions verify role-based routing, overview/list API calls, tenant creation, and status updates.
- Full Next.js/NestJS compilation, Prisma generation, PostgreSQL runtime tests, and browser end-to-end tests are not claimed; dependencies/database are not installed in this environment.
