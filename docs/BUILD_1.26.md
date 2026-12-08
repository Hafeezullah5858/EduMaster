# EduMaster Build 1.26 — Parent/Teacher Messaging API

## Implemented in source
- Added a tenant-scoped `ParentTeacherMessage` data model and PostgreSQL migration.
- Added a database trigger that rejects cross-school references even if application checks are bypassed.
- Added authenticated portal endpoints to send and retrieve parent/teacher messages for a specific student.
- Parent access is validated against the student's guardian link; teachers are validated against the student's assigned class.
- Recipient portal accounts must be active and belong to the same school.
- Message reads are marked for the receiving account; retrieval is limited to the authenticated conversation participants and latest 200 messages.
- Message body is trimmed and limited to 5,000 characters.

## API
- `POST /api/v1/portal/messages` — `{ "studentId": "UUID", "counterpartId": "UUID", "content": "..." }`
- `GET /api/v1/portal/messages/:studentId/:counterpartId` — list the authenticated parent/teacher conversation.

For parents, `counterpartId` is the assigned teacher ID. For teachers, it is the linked guardian ID.

## Validation status
The new static integration test checks tenant and relationship authorization. It does not replace Prisma validation, TypeScript compilation, PostgreSQL migration execution, API integration tests, or mobile UI testing. Those runtime checks remain blocked in this workspace because package registry access and the required local SDK/database services are unavailable.

## Remaining work
The mobile messaging screens, push notifications, notification preferences, attachment handling, moderation/reporting, and end-to-end tests are not included in this build. This is a development increment, not a production-ready release.
