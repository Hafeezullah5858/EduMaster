# Build 1.30 — Manual SaaS subscription payment ledger

- Added an additive PostgreSQL migration and Prisma model for immutable manual SaaS subscription payment records.
- Super Admin can record a payment against a subscription belonging to the selected school. Supported methods: cash, bank transfer, cheque, and other. No online payment gateway or card processing is included.
- Each record receives a unique receipt number and stores PKR amount, received date, optional reference, notes, and recording actor.
- Added school-scoped, paginated payment history with aggregate totals and a receipt-detail endpoint suitable for a printable receipt view.
- Payment creation and platform audit event are committed in one database transaction. Payment records are not editable or deletable through these endpoints.
- Static regression checks cover schema, migration, ownership validation, transaction/audit coupling, pagination, and Super Admin route protection.

## Validation limitations
Prisma generation/validation, NestJS full type-check/build, PostgreSQL migration execution, API integration tests, and browser receipt printing remain unverified because dependencies and a configured PostgreSQL instance are unavailable in this environment. The repository still lacks a complete initial migration for its core schema; this additive migration must not be applied to an unverified database.
