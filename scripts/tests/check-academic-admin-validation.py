from pathlib import Path

root = Path(__file__).resolve().parents[2]
dto = (root / 'apps/api/src/modules/academic-admin/academic-admin.dto.ts').read_text()
service = (root / 'apps/api/src/modules/academic-admin/academic-admin.service.ts').read_text()

checks = {
    'class assignment IDs require UUID validation': '@IsUUID() classId!: string;' in dto and '@IsUUID() teacherId!: string;' in dto,
    'class lead flag requires boolean validation': '@IsOptional() @IsBoolean() isClassLead?: boolean;' in dto,
    'timetable foreign IDs require UUID validation': all(f'@IsUUID() {field}!: string;' in dto for field in ('classId', 'subjectId', 'teacherId')),
    'exam foreign IDs require UUID validation': '@IsUUID() classId!: string;' in dto and '@IsUUID() subjectId!: string;' in dto,
    'result foreign IDs require UUID validation': '@IsUUID() examId!: string;' in dto and '@IsUUID() studentId!: string;' in dto,
    'class lead promotion is transactional': 'this.prisma.$transaction(async (tx)' in service,
    'only one class lead is retained when promoted': 'where: { schoolId, classId: dto.classId, isClassLead: true }' in service and 'data: { isClassLead: false }' in service,
    'omitted class lead flag preserves current assignment': 'dto.isClassLead === undefined ? {} : { isClassLead: dto.isClassLead }' in service,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
