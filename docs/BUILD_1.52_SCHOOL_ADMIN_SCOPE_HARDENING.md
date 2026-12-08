# Build 1.52 — School Admin Scope Hardening

## Changes
- School-scoped API routes now reject requests whose authenticated principal has no school ID before calling Prisma.
- Full student directory and student detail routes are restricted to school administrators and scoped super administrators.
- Full attendance register is restricted to school administrators and scoped super administrators; teacher attendance marking remains available.
- Class listing requires a school context and a supported portal role; class creation remains administrator-only.
- All fee invoice, receipt, and payment endpoints enforce school context in addition to finance-role checks.
- Added a static regression suite for these authorization and tenant-scope guarantees.

## Verification
Run `./scripts/tests/run-static-suite.sh` from the repository root. These are static source checks only; they do not replace NestJS compilation, API integration tests, or live PostgreSQL tenant-isolation tests.

## Outstanding release gates
- Install dependencies and run NestJS/Next.js builds and Prisma validation/generation.
- Execute migrations and cross-tenant authorization tests against a staging PostgreSQL database.
- Complete remaining academic workflows and Android/iOS packaging and device tests.
- Configure production secrets, email/SMS/push providers, monitoring, and verified backup/restore.
