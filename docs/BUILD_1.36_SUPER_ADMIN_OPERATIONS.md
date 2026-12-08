# Build 1.36 — Super Admin platform operations

## Delivered in source

- Allowlisted platform settings with server-side validation and transactional audit records.
- Maintenance mode enforcement for staff and portal API requests; Super Admin access remains available to disable maintenance mode.
- Configured session lifetime is applied when issuing new staff and portal JWTs.
- Platform announcements can target all schools or one school and optional role audiences, with start/end windows and activation controls.
- School staff can read currently active announcements matching their school and role.
- School Admins can submit and list school-scoped support tickets.
- Super Admin can list, prioritize, assign and change support-ticket status/resolution notes; ticket changes are audited.
- Super Admin web controls for platform settings, announcements and support triage; School Admin web workspace displays announcements and provides ticket submission/status.

## Important limitations

- No email, SMS or push provider is configured. Announcement records are available through authenticated APIs; external delivery is not implemented.
- Brand name, default locale, timezone and upload-size settings are stored and editable, but are not yet consumed by every UI/runtime component. Currency is intentionally restricted to PKR.
- MFA/2FA enrollment, recovery workflows, persistent session/device revocation and external tamper-resistant audit retention remain outstanding.
- Backup/restore scripts exist, but scheduled backup orchestration, offsite retention and restore drills remain deployment tasks.
- The new migration is additive and references the existing `schools` table. The repository still lacks a reviewed, complete initial PostgreSQL baseline migration for all core tables.
- Full Prisma validation/generation, NestJS and Next.js production builds, PostgreSQL migration/integration tests and Flutter builds were not run in this environment. Python source regression tests and TypeScript/TSX syntax transpilation are not substitutes for those checks.
