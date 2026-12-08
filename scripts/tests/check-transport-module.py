from pathlib import Path

root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
service = (root / 'apps/api/src/modules/transport/transport.service.ts').read_text()
controller = (root / 'apps/api/src/modules/transport/transport.controller.ts').read_text()
app = (root / 'apps/api/src/modules/app.module.ts').read_text()
guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
catalog = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
migration = (root / 'apps/api/prisma/migrations/20261208160000_transport_management/migration.sql').read_text()
portal = (root / 'apps/api/src/modules/portal/portal.service.ts').read_text()
checks = {
    'Prisma schema includes routes, vehicles and student assignments': 'model TransportRoute {' in schema and 'model TransportVehicle {' in schema and 'model TransportAssignment {' in schema,
    'migration adds transport tables and tenant triggers': 'CREATE TABLE "transport_routes"' in migration and 'CREATE TABLE "transport_vehicles"' in migration and 'CREATE TABLE "transport_assignments"' in migration and 'transport_assignments_tenant_scope' in migration,
    'transport module is registered and module-policy protected': 'TransportModule' in app and "path.startsWith('transport')) return 'transport'" in guard and "{ key: 'transport', label: 'Transport' }" in catalog,
    'transport routes require school administrator context': "user.schoolId?.trim()" in controller and "['school_admin', 'super_admin']" in controller,
    'vehicle creation verifies same-school route': "where: { id: dto.routeId, schoolId, isActive: true }" in service,
    'assignment verifies same-school student and vehicle': "where: { id: dto.studentId, schoolId, isActive: true }" in service and "where: { id: dto.vehicleId, schoolId, isActive: true, route: { isActive: true } }" in service,
    'assignment enforces capacity transactionally': "isolationLevel: 'Serializable'" in service and 'occupied >= vehicle.capacity' in service,
    'Student and Parent portal APIs expose assigned transport details': portal.count('transportAssignment: { select: { isActive: true, pickupPoint: true') >= 2 and 'driverPhone: true' in portal,
    'active assignments prevent route and vehicle deactivation': 'Deactivate or move the route vehicles before deactivating this route' in service and 'Move or deactivate assigned students before deactivating this vehicle' in service,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
