# EduMaster Build 1.18 — Subscription lifecycle controls

## Added
- School staff API access now checks the latest subscription after verifying the user's active school membership.
- Expired subscriptions are lazily marked `EXPIRED` on staff access attempts and access is denied with a renewal message.
- Future-dated, past-due, cancelled, and expired subscriptions cannot access school staff APIs.
- Super Admin access is not blocked by a school's subscription state, so billing can be corrected.
- Student/teacher/parent portal login applies the same latest-subscription checks and lazily marks expired subscriptions.
- Super Admin subscription alerts endpoint: `GET /api/v1/super-admin/subscription-alerts?withinDays=30` (1–365 days).
- Super Admin expiry reconciliation endpoint: `POST /api/v1/super-admin/subscriptions/sync-expiry`.
- Alerts report expired subscriptions, subscriptions ending within the requested window, and schools without an assigned subscription.

## Important behavior
- Schools without a subscription record remain accessible for backward compatibility with existing trial registrations. They are surfaced separately in `withoutSubscription` alerts so Super Admin can assign a plan.
- Expiry is enforced on login/authorized API access and can also be reconciled manually by Super Admin. No background scheduler is claimed or configured in this build.
- No payment gateway has been added; subscription assignment and renewal remain manual Super Admin actions.

## Validation limitations
- Source-level checks and ZIP integrity checks are run for this build.
- Full NestJS compilation, Prisma client generation/schema validation, database migration/runtime tests, and end-to-end tests require dependencies and a PostgreSQL environment, which are not available in this workspace.
