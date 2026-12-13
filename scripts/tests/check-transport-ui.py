from pathlib import Path

root = Path(__file__).resolve().parents[2]
page = (root / 'apps/web/app/page.tsx').read_text()
mobile = (root / 'apps/mobile/lib/src/edumaster_app.dart').read_text()
checks = {
    'dashboard loads transport routes vehicles and assignments': 'async function loadTransport' in page and "fetch(API+'/transport/routes" in page and "fetch(API+'/transport/vehicles" in page and "fetch(API+'/transport/assignments" in page,
    'route form creates route and monthly fee': 'async function createTransportRoute' in page and 'baseMonthlyFee:Number(transportRouteFee)' in page,
    'vehicle form records route driver and capacity': 'async function createTransportVehicle' in page and 'capacity:Number(transportCapacity)' in page and 'driverName:transportDriverName.trim()' in page,
    'student assignment posts pickup point and fee': 'async function assignTransportStudent' in page and 'pickupPoint:transportPickupPoint.trim()' in page,
    'route vehicle and assignment can be deactivated': "deactivateTransportItem('routes/'+route.id" in page and "deactivateTransportItem('vehicles/'+vehicle.id" in page and "deactivateTransportItem('assignments/'+item.id" in page,
    'Student and Parent apps display assigned route and driver information': '_transportCard' in mobile and "'pickupPoint'" in mobile and "'driverPhone'" in mobile,
    'transport dashboard is module gated': 'schoolModuleVisibility.transport !== false' in page,
    'assignment choices are limited to active students and available vehicles': 'students.filter(item=>item.isActive)' in page and "transportVehicles.filter(item=>item.isActive&&((item._count?.assignments??0)<item.capacity||transportAssignments.find(a=>a.id===transportAssignmentEditingId)?.vehicle.id===item.id))" in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
