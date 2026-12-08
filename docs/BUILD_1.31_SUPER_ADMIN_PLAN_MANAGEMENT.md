# Build 1.31 — Super Admin subscription plan management

## Added
- Super Admin loads the subscription plan catalog on sign-in.
- UI supports creating plans with normalized plan codes, billing interval and PKR price.
- UI supports activating/deactivating plans. Deactivation blocks new assignments while preserving existing subscription history.
- School billing panel supports assigning an active plan with a required start/end date range. Existing assignment service closes previous active/trial/past-due subscription records before creating the replacement and writes a platform audit event in the same transaction.
- No payment gateway was added; collections remain manual only.

## Validation
Static source assertions cover plan loading, creation, activation/deactivation, audit coverage and subscription assignment. Full type-check/build and PostgreSQL integration tests remain required in an environment with dependencies and database access.
