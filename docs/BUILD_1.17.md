# EduMaster Build 1.17

## Super Admin subscription controls
- Create, list, and update subscription plans (PKR pricing; monthly, quarterly, yearly, or custom intervals).
- Assign a plan to a school with explicit start/end dates using a database transaction.
- Assignment cancels the prior trial/active/past-due subscription and activates the selected plan and school.
- View a school's subscription history.
- All routes are protected by JWT and an explicit `super_admin` role check.
- No payment gateway or automatic payment collection is included; this is manual admin-side subscription management.

## Validation
Source-level checks and ZIP integrity are run for this build. Full dependency-backed compilation and PostgreSQL migration/runtime tests must still be run in a configured environment before production deployment.
