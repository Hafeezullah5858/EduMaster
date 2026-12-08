# Build 1.64 — In-App Fee Notifications

## Product decision
Fee notifications are application-only. No SMS, WhatsApp, email, paid messaging provider, Firebase push service, or payment gateway is used by this feature.

## Included
- Replaced the Build 1.63 SMS/push outbox workflow with persistent in-app notifications.
- Fee invoice creation generates a voucher-available notification for the linked student and linked parent portal accounts.
- Manual payment recording generates a payment-received or fee-paid notification for those same accounts.
- Notifications are tenant-scoped and addressed to the exact portal account; parents only receive events for linked children.
- Student/parent portal endpoints:
  - `GET /api/v1/portal/notifications`
  - `GET /api/v1/portal/notifications?unreadOnly=true`
  - `POST /api/v1/portal/notifications/:id/read`
  - `POST /api/v1/portal/notifications/read-all`
- Notifications support read/unread state and unread counts.
- Removed SMS reminder queue endpoints and the SMS/push outbox model from the active Prisma schema.

## Free-tier policy
The feature uses the existing PostgreSQL/Supabase database only. It does not require Firebase or any paid provider. Database storage, request quotas, and hosting limits still depend on the provider's current free-tier terms.

## Migration
The new migration removes the Build 1.63 `fee_notifications` table and creates `in_app_notifications`. Review and back up the database before applying migrations. No production database was changed.

## Verification limits
Static source checks and ZIP integrity checks are included in this delivery. Prisma generation, TypeScript compilation, PostgreSQL migration execution, and full runtime/mobile UI testing require the project dependencies and a configured database and have not been claimed as complete.
