# EduMaster Build 1.58 — Operational Alert API

## Implemented

- Added authenticated Super Admin endpoints to list operational alerts, filter by lifecycle status/severity/type, acknowledge open alerts, and resolve open or acknowledged alerts.
- Alert listing is paginated (maximum 100 per page) and returns the count of currently open critical alerts.
- Alert state transitions record the acting Super Admin and timestamps.
- Added a trusted server-side `record()` service method. It is not exposed as a public HTTP endpoint. Repeated events with the same stable alert key are deduplicated and counted; a recurrence reopens the alert and clears prior acknowledgement/resolution fields.
- Registered the module in the NestJS application.

## Not yet implemented / not to be represented as live

- No polling/monitoring worker currently calls `record()`.
- No scheduled backup runner, storage-capacity poller, server heartbeat, failed-sync event hook, or unauthorized-login alert hook is wired yet.
- No email, SMS, Firebase push delivery, or Admin web dashboard UI is included in this build.
- API build and Prisma client generation require dependencies and a generated client; those tools were not available in the isolated workspace. Run these checks in staging before deployment.

## API routes

- `GET /super-admin/operational-alerts?page=1&pageSize=25&status=OPEN&severity=CRITICAL&type=DATABASE_BACKUP_FAILED`
- `PATCH /super-admin/operational-alerts/:id/acknowledge`
- `PATCH /super-admin/operational-alerts/:id/resolve`

All routes require a valid JWT session and `super_admin` role.
