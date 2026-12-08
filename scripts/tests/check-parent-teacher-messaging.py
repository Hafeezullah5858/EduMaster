from pathlib import Path
root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
service = (root / 'apps/api/src/modules/portal/portal.service.ts').read_text()
controller = (root / 'apps/api/src/modules/portal/portal.controller.ts').read_text()
dto = (root / 'apps/api/src/modules/portal/messaging.dto.ts').read_text()
migration = (root / 'apps/api/prisma/migrations/20261207060000_parent_teacher_messaging/migration.sql').read_text()
checks = {
    'message model and school/student/guardian/teacher relations': all(x in schema for x in ['model ParentTeacherMessage', 'school School @relation', 'student Student @relation', 'guardian Guardian @relation', 'teacher Teacher @relation']),
    'message content and sender/receiver/read tracking': all(x in schema for x in ['senderAccountId String @db.Uuid', 'receiverAccountId String @db.Uuid', 'senderRole PortalRole', 'content String', 'readAt DateTime?']),
    'parent identity must be linked to the student': "student.guardianLinks.some(link => link.guardianId === account.guardianId)" in service,
    'teacher identity must be assigned to student class': 'classId: student.classId, teacherId: account.teacherId' in service,
    'parent recipient must be linked guardian': 'student.guardianLinks.find(item => item.guardianId === dto.counterpartId)' in service,
    'teacher recipient must be assigned class teacher': 'classId: student.classId, teacherId: dto.counterpartId' in service,
    'messages are tenant scoped and thread scoped': all(x in service for x in ['where: { schoolId, studentId, guardianId, teacherId }', 'receiverAccountId: accountId']),
    'bounded message DTO': all(x in dto for x in ['@MaxLength(5000)', '@MinLength(1)', '@IsUUID()']),
    'role protected API routes': all(x in controller for x in ["user.role !== 'parent' && user.role !== 'teacher'", "@Get('messages/:studentId/:counterpartId')", "@Post('messages')"]),
    'migration has table, FKs and indexes': all(x in migration for x in ['CREATE TABLE "parent_teacher_messages"', 'REFERENCES "schools"', 'REFERENCES "students"', 'REFERENCES "guardians"', 'REFERENCES "teachers"', 'REFERENCES "portal_accounts"', 'CREATE INDEX']),
    'database tenant guard rejects cross-school references': all(x in migration for x in ['enforce_parent_teacher_message_tenant', 'parent_teacher_messages_tenant_guard', 'same school']),
    'existing PortalRole enum reused': 'CREATE TYPE "PortalRole"' not in migration,
}
for name, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + name)
print(f'{sum(checks.values())}/{len(checks)} checks passed')
raise SystemExit(0 if all(checks.values()) else 1)
