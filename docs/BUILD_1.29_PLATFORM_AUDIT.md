# Build 1.29 — Super Admin platform audit foundation

- Added an append-only-by-application platform audit log table with actor ID, action, entity, entity ID, JSON metadata, and indexed timestamp/entity/actor lookup paths.
- Added a Super Admin-only paginated audit-log read endpoint with bounded page size and stable ordering.
- School creation/status changes, administrator invitation creation/revocation, subscription-plan creation/updates, expiry reconciliation, and school subscription assignments now write audit records in the same database transaction as the business mutation. The Super Admin web dashboard now displays recent audit events and uses the paginated school registry endpoint. If audit insertion fails, the corresponding mutation rolls back.
- Added a forward-only additive SQL migration and static regression checks in CI.

## Scope and validation boundary

This is an audit foundation, not a tamper-proof or immutable compliance ledger. Database owners can still alter records; production hardening should add restricted database permissions, external log shipping/WORM retention, retention policy, export controls, and monitoring. Some non-mutating reads and future platform operations still need coverage. Migration execution, Prisma generation, API build, PostgreSQL integration tests, and security review still require the project's full dependency/database environment.
