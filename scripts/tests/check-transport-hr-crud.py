#!/usr/bin/env python3
"""Static regression checks for transport editing and employee deactivation."""
from pathlib import Path
root = Path(__file__).resolve().parents[2]
dto = (root / "apps/api/src/modules/transport/transport.dto.ts").read_text()
controller = (root / "apps/api/src/modules/transport/transport.controller.ts").read_text()
service = (root / "apps/api/src/modules/transport/transport.service.ts").read_text()
hr_controller = (root / "apps/api/src/modules/hr-payroll/hr-payroll.controller.ts").read_text()
hr_service = (root / "apps/api/src/modules/hr-payroll/hr-payroll.service.ts").read_text()
page = (root / "apps/web/app/page.tsx").read_text()
checks = {
    "transport route and vehicle update DTOs exist": "class UpdateTransportRouteDto" in dto and "class UpdateTransportVehicleDto" in dto,
    "transport PATCH routes require school administrator context": "@Patch('routes/:id')" in controller and "@Patch('vehicles/:id')" in controller and "this.assertSchool(user)" in controller,
    "route updates verify tenant scope": "async updateRoute" in service and "where: { id, schoolId }" in service,
    "vehicle updates validate active school route": "async updateVehicle" in service and "isActive: true" in service and "Capacity cannot be lower than current active assignments" in service,
    "transport dashboard exposes route and vehicle edit actions": "setTransportRouteEditingId(route.id)" in page and "setTransportVehicleEditingId(vehicle.id)" in page,
    "transport forms switch between create and update": "transportRouteEditingId?'/'+transportRouteEditingId:''" in page and "transportVehicleEditingId?'/'+transportVehicleEditingId:''" in page,
    "transport assignment edit keeps the student fixed and exposes update controls": "setTransportAssignmentEditingId(item.id)" in page and "disabled={!!transportAssignmentEditingId}" in page and "Update assignment" in page,
    "employee deactivation is a school-scoped endpoint": "@Delete('employees/:id')" in hr_controller and "this.assertAdmin(u)" in hr_controller,
    "employee deactivation preserves history and writes audit": "async deactivateEmployee" in hr_service and "isActive: false" in hr_service and "hr.employee.deactivated" in hr_service,
}
for label, ok in checks.items():
    print(("PASS" if ok else "FAIL") + " - " + label)
if not all(checks.values()):
    raise SystemExit(1)
print(f"{len(checks)} transport and HR checks passed")
