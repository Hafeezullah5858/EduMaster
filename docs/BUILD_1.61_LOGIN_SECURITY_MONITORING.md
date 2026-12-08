# Build 1.61 — Login Security Monitoring

- Added append-only platform audit events for successful and failed staff sign-ins, blocked locked-account attempts, MFA failures, and successful/failed student, teacher and parent portal sign-ins.
- Unknown staff email addresses and portal identifiers are SHA-256 hashed before being written to audit metadata; raw passwords, access codes and OTP values are never logged.
- Staff session records now capture the request IP address alongside device/browser metadata. IP capture uses the framework request IP; production proxy trust must be configured narrowly so clients cannot spoof it.
- Added a Super Admin-only `GET /api/v1/super-admin/security/overview` endpoint with 24-hour login totals, current staff lockout count and up to 100 recent security events.
- Added a Super Admin web dashboard panel for recent security activity. Existing per-user session inspection/revocation and account unlock controls remain available.
- Added 15 focused static regression checks. The complete 28-script static regression suite and the additional admissions suite pass.

## Validation limitations

- The API and web dependency trees are not installed in this execution environment; TypeScript/Next.js production compilation and Prisma Client generation could not be completed. The compiler reports missing dependencies and generated Prisma Client types, so a successful build is **not** claimed.
- No live Supabase database was contacted, no migration was applied, and no real login attack simulation was run.
- This milestone records and displays authentication events; it does not replace edge/WAF rate limiting. Before public deployment, configure HTTPS, trusted-proxy IP handling, and per-IP plus per-account rate limits at the reverse proxy or API gateway.
