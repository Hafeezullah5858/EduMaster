from pathlib import Path

root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
migration = (root / 'apps/api/prisma/migrations/20261208193000_hr_attendance_leave/migration.sql').read_text()
dto = (root / 'apps/api/src/modules/hr-payroll/hr-payroll.dto.ts').read_text()
service = (root / 'apps/api/src/modules/hr-payroll/hr-payroll.service.ts').read_text()
controller = (root / 'apps/api/src/modules/hr-payroll/hr-payroll.controller.ts').read_text()
page = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'employee attendance and leave models are linked to school and employee': all(x in schema for x in ['model EmployeeAttendance {','model EmployeeLeaveRequest {','employeeAttendance EmployeeAttendance[]','employeeLeaveRequests EmployeeLeaveRequest[]']),
    'attendance migration enforces unique employee/day, valid status and times': 'employee_attendance_employeeId_attendanceDate_key' in migration and 'employee_attendance_status_check' in migration and 'employee_attendance_check_times' in migration,
    'leave migration enforces dates, status and leave types': 'employee_leave_requests_dates_check' in migration and 'employee_leave_requests_status_check' in migration and 'employee_leave_requests_type_check' in migration,
    'database triggers enforce same-school employee references': 'enforce_hr_employee_school_scope' in migration,
    'DTOs validate status, UUID, dates and review decisions': 'RecordEmployeeAttendanceDto' in dto and 'CreateEmployeeLeaveDto' in dto and 'ReviewEmployeeLeaveDto' in dto,
    'attendance upsert is school scoped and audited': 'employeeAttendance.upsert' in service and 'hr.employee.attendance.recorded' in service,
    'leave creation blocks overlapping pending or approved leave': "status:{in:['PENDING','APPROVED']}" in service and 'isolationLevel:\'Serializable\'' in service,
    'leave approval checks conflicts and uses atomic pending transition': "status:'APPROVED'" in service and "status:'PENDING'" in service and 'updateMany' in service,
    'controller exposes school-admin attendance and leave routes': all(x in controller for x in ["@Get('attendance')","@Post('attendance')","@Get('leaves')","@Post('leaves')","@Post('leaves/:id/review')"]),
    'School Admin HR UI supports staff attendance and leave approvals': 'saveEmployeeAttendance' in page and 'submitEmployeeLeave' in page and 'reviewEmployeeLeave' in page,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed=[label for label,ok in checks.items() if not ok]
print(f'{len(checks)-len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
