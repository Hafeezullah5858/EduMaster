# EduMaster Build 1.16 — School administrator invitations

## Included
- Super Admin can issue a school-scoped administrator invitation for a school.
- Invitation token is generated with 256 bits of randomness; only its SHA-256 hash is stored.
- Invitations expire after 48 hours. A new invitation for the same school/email revokes earlier pending invitations.
- Super Admin can list invitation metadata and revoke pending invitations.
- Invitee accepts through a public API endpoint, chooses a password, and receives a school-admin session.
- Acceptance creates the user and school membership in one database transaction; the invitation is marked accepted and cannot be reused.
- Suspended/cancelled schools cannot issue or accept invitations.

## API
- `POST /api/v1/super-admin/schools/:id/admin-invitations` (Super Admin)
- `GET /api/v1/super-admin/schools/:id/admin-invitations` (Super Admin)
- `PATCH /api/v1/super-admin/schools/:id/admin-invitations/:invitationId/revoke` (Super Admin)
- `POST /api/v1/auth/accept-school-admin-invitation` (public; token + chosen password)

The create response exposes the raw token once and explicitly requires delivery through a trusted private channel. A production email provider and invitation email template are not configured in this build. Do not put invitation tokens in public logs or support tickets.

## Database
Apply the migration `202612070001_school_admin_invitations` before using these endpoints, then run Prisma client generation.

## Verification status
Source-level checks and ZIP integrity are run for this build. Full NestJS compilation, Prisma migration execution, PostgreSQL transaction tests, and email delivery tests require installed dependencies and a configured database/provider and are not claimed as passed.
