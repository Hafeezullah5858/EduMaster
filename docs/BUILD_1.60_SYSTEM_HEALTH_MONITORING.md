# EduMaster Build 1.60 — System Health Monitoring

## Super Admin endpoint

`GET /super-admin/system-health` (JWT required; role must be `super_admin`). Returns API uptime, process memory, PostgreSQL version, database size, active/max connections and configured storage utilization. It intentionally does not expose credentials, connection strings, hostnames or raw SQL errors.

## Capacity alerts

Set `DB_STORAGE_LIMIT_BYTES` to the actual storage quota assigned to this database and optionally `DB_STORAGE_WARN_PERCENT` (default 80). The monitor records a warning at the threshold and critical at 95%. Without a configured quota, absolute storage utilization is reported as unknown rather than guessed. High connection use (85% of PostgreSQL `max_connections`) generates an operational warning. Database query failure generates a critical server/database connectivity alert.

## Operational limitations

This endpoint runs when called; it is not a background scheduler. Configure an external authenticated monitoring scheduler to call it periodically and separately monitor API liveness. Container disk, Supabase project-wide storage quota, object storage and provider outages require provider-level metrics/monitoring; PostgreSQL database size is not the same as total Supabase storage. Do not treat this endpoint as proof that a backup can be restored. Use the separate backup restore-drill procedure.

## Security

Only Super Admin JWT sessions can access detailed metrics. The public `/health` liveness endpoint remains separate and returns no infrastructure details. Never put a long-lived Super Admin JWT in cron files; use a short-lived service identity or a dedicated monitoring credential with narrowly scoped permissions when that authentication mechanism is implemented.
