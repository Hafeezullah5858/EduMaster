# Build 1.63 — Fee Notification Outbox

## Included
- Added a tenant-scoped `FeeNotification` persistence model and PostgreSQL migration.
- Added `POST /fees/reminders/queue` to create reminders for unpaid, partially paid, or overdue invoices whose students have a guardian phone number.
- Added `GET /fees/reminders` with optional `queued`, `sending`, `sent`, and `failed` status filtering.
- Added idempotency per school, invoice, channel, and reminder kind.
- Queue and history endpoints require a school-scoped authenticated finance role.

## Important operational limitation
This build persists reminders in an outbox only. It does not send SMS or Firebase push messages, does not claim delivery, and does not include an automatic scheduler/worker. A configured provider adapter, retry worker, and scheduled trigger must be implemented and tested before enabling real delivery. The `daysAhead` queue parameter is capped at 30 days. The endpoint can be called by a trusted school finance administrator.

## Migration
Apply `20261208100000_fee_notification_outbox` through the normal reviewed Prisma migration process after taking a database backup. No production database was modified as part of this source change.

## Validation
All 29 repository Python static checks pass, including updated schema-count and school-scope assertions. Nine additional feature-specific structural checks pass. Prisma generation, TypeScript compilation, PostgreSQL migration execution, provider delivery, and end-to-end runtime tests were not run because dependencies and a configured database/provider are not present in this workspace.
