# EduMaster Build 1.62 — API Rate Limiting & Authentication Abuse Protection

## Included
- Global NestJS guard for staff login, portal login, password reset, and school-admin invitation acceptance.
- Per-IP + per-identifier throttling; identifiers are HMAC-SHA256 keyed with AUTH_RATE_LIMIT_HMAC_SECRET (falls back to JWT_ACCESS_SECRET) and raw identifiers are not retained.
- HTTP 429 responses include Retry-After.
- Expired buckets are pruned and the in-process map has a hard entry cap.

## Default thresholds
- Staff login: 10 attempts / 60 seconds / IP + normalized identifier.
- Portal login: 12 attempts / 60 seconds / IP + normalized identifier.
- Password reset and invitation acceptance: 5 attempts / 60 seconds / IP + normalized identifier.
- AUTH_RATE_LIMIT_WINDOW_MS may override the window in milliseconds.

## Important deployment limitation
This guard is process-local. It protects a single API process but does NOT coordinate limits across multiple replicas, serverless instances, or restarts. Before horizontal scaling/production, replace or front it with a shared Redis-backed limiter at the ingress/API gateway. Do not trust forwarded IP headers unless the deployment proxy chain is explicitly configured and verified. Configure a unique random AUTH_RATE_LIMIT_HMAC_SECRET (32+ chars) in production; never commit secrets.

## Validation
Static regression checks verify route coverage, thresholds, HMAC identity handling, bounded memory, and 429 retry headers. Full NestJS compilation, load tests, multi-instance tests, and live Supabase tests remain deployment-stage checks.
