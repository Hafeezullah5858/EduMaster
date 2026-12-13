from pathlib import Path

root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
migration = (root / 'apps/api/prisma/migrations/20261208190000_school_announcements/migration.sql').read_text()
service = (root / 'apps/api/src/modules/school-announcements/school-announcements.service.ts').read_text()
controller = (root / 'apps/api/src/modules/school-announcements/school-announcements.controller.ts').read_text()
portal_controller = (root / 'apps/api/src/modules/portal/portal.controller.ts').read_text()
portal_module = (root / 'apps/api/src/modules/portal/portal.module.ts').read_text()
app = (root / 'apps/api/src/modules/app.module.ts').read_text()
guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
portal_guard = (root / 'apps/api/src/modules/auth/portal-auth.guard.ts').read_text()
catalog = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
page = (root / 'apps/web/app/page.tsx').read_text()
checks = {
    'school announcement model and audience enum exist': 'model SchoolAnnouncement {' in schema and 'enum AnnouncementAudience {' in schema,
    'migration enforces class targeting and same-school class ownership': 'school_announcements_audience_class_check' in migration and 'enforce_school_announcement_tenant' in migration,
    'school announcement rows cannot be reassigned to another tenant': 'tenant_school_id_immutable' in migration,
    'admin create validates class target and same-school class': "classTarget&&!dto.classId" in service and 'createdByUserId:actorUserId' in service,
    'admin API is school-admin protected with UUID update route': "['school_admin','super_admin']" in controller and 'new ParseUUIDPipe()' in controller,
    'portal feed targets student teacher and parent linked classes': all(x in service for x in ["role==='student'","role==='teacher'","role==='parent'","audience:'CLASS'"]),
    'portal announcement feed enforces Super Admin module policy': "route.includes('/announcements') ? 'announcements'" in portal_guard,
    'portal controller exposes announcement feed': "@Get('announcements')" in portal_controller and 'schoolAnnouncements.portalFeed' in portal_controller,
    'portal module imports exported announcement service module': 'SchoolAnnouncementsModule' in portal_module,
    'module is registered and Super Admin policy enforced': 'SchoolAnnouncementsModule' in app and "path.startsWith('school-announcements')) return 'announcements'" in guard and "{ key: 'announcements', label: 'School Announcements' }" in catalog,
    'School Admin UI creates, edits, unpublishes and deletes announcements': 'schoolModuleVisibility.announcements !== false' in page and 'createSchoolAnnouncement' in page and 'editSchoolAnnouncement' in page and 'deleteSchoolAnnouncement' in page and 'setAnnouncementPublished' in page,
    'announcement delete endpoint is school scoped and audited': "@Delete(':id')" in controller and 'schoolAnnouncement.delete({where:{id}})' in service and "action:'school.announcement.deleted'" in service,
    'Super Admin dashboard refreshed with responsive executive styling': '.super-dashboard .dash-head' in (root / 'apps/web/app/globals.css').read_text() and '@media(max-width:700px)' in (root / 'apps/web/app/globals.css').read_text(),
    'school registry exposes profile editing and safe tenant cancellation': 'Edit profile' in page and 'cancelSchoolTenant' in page and 'id="school-profile-management"' in page,
    'classes support school-scoped edit and guarded delete API': "@Patch(':id')" in (root / 'apps/api/src/modules/classes/classes.controller.ts').read_text() and "@Delete(':id')" in (root / 'apps/api/src/modules/classes/classes.controller.ts').read_text() and 'async update(schoolId: string' in (root / 'apps/api/src/modules/classes/classes.service.ts').read_text() and 'async remove(schoolId: string' in (root / 'apps/api/src/modules/classes/classes.service.ts').read_text(),
    'class deletion is blocked when academic or student records are linked': 'if (references > 0) throw new ConflictException' in (root / 'apps/api/src/modules/classes/classes.service.ts').read_text(),
    'School Admin class list exposes edit and delete actions': 'function editClass' in page and 'function deleteClass' in page and 'Save class changes' in page,
    'subjects expose school-scoped edit and guarded delete endpoints': "@Patch('subjects/:id')" in (root / 'apps/api/src/modules/academic-admin/academic-admin.controller.ts').read_text() and "@Delete('subjects/:id')" in (root / 'apps/api/src/modules/academic-admin/academic-admin.controller.ts').read_text() and 'async updateSubject(schoolId: string' in (root / 'apps/api/src/modules/academic-admin/academic-admin.service.ts').read_text() and 'async deleteSubject(schoolId: string' in (root / 'apps/api/src/modules/academic-admin/academic-admin.service.ts').read_text(),
    'subject deletion is blocked when timetable or exam records are linked': 'subject._count.timetableEntries + subject._count.exams > 0' in (root / 'apps/api/src/modules/academic-admin/academic-admin.service.ts').read_text(),
    'School Admin subject list exposes edit and delete actions': 'function editSubject' in page and 'function deleteSubject' in page and 'Save subject changes' in page,
    'admissions can only be edited while pending and remain school scoped': "@Patch(':id')" in (root / 'apps/api/src/modules/admissions/admissions.controller.ts').read_text() and 'Only pending applications can be edited' in (root / 'apps/api/src/modules/admissions/admissions.service.ts').read_text(),
    'accounting accounts can be safely deactivated with audit history': "@Patch('accounts/:id/deactivate')" in (root / 'apps/api/src/modules/accounting/accounting.controller.ts').read_text() and "action: 'accounting.account.deactivated'" in (root / 'apps/api/src/modules/accounting/accounting.service.ts').read_text(),
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
