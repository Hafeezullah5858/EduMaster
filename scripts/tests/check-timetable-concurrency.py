from pathlib import Path

root = Path(__file__).resolve().parents[2]
service = (root / 'apps/api/src/modules/academic-admin/academic-admin.service.ts').read_text()
checks = {
    'timetable overlap query runs inside transaction': 'this.prisma.$transaction(async (tx)' in service and 'tx.timetableEntry.findFirst' in service,
    'timetable transaction uses serializable isolation': "isolationLevel: 'Serializable'" in service,
    'overlap checks both class and teacher': 'OR: [{ classId: dto.classId }, { teacherId: dto.teacherId }]' in service,
    'overlap uses interval intersection checks': 'startsAt: { lt: dto.endsAt }' in service and 'endsAt: { gt: dto.startsAt }' in service,
    'concurrent transaction conflicts return retryable conflict': "error?.code === 'P2034'" in service and 'Timetable changed concurrently; please retry' in service,
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
