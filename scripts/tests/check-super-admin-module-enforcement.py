from pathlib import Path
root = Path(__file__).resolve().parents[2]
guard = (root / 'apps/api/src/modules/auth/jwt-auth.guard.ts').read_text()
web = (root / 'apps/web/app/page.tsx').read_text()
portal_guard = (root / 'apps/api/src/modules/auth/portal-auth.guard.ts').read_text()
policy_controller = (root / 'apps/api/src/modules/super-admin/module-policy.controller.ts').read_text()
checks = {
    'global and school policy queried for each mapped school API': 'platformModuleSetting.findUnique' in guard and 'schoolModuleSetting.findUnique' in guard,
    'disabled modules rejected at API boundary': "platformPolicy?.enabled === false || schoolPolicy?.enabled === false" in guard and 'ForbiddenException' in guard,
    'students teachers parents attendance classes fees mapped': all(f"return '{k}'" in guard for k in ['students','teachers','parents','attendance','classes','fees']),
    'academic routes map to classes timetable and exams': all(f"return '{k}'" in guard for k in ['timetable','exams']),
    'super admin web loads global policy': '/super-admin/module-settings' in web,
    'super admin web loads school overrides': '/module-settings`' in web,
    'global enabled and visibility toggles rendered': "updateModuleSetting(module,'platform','enabled'" in web and "updateModuleSetting(module,'platform','visible'" in web,
    'school overrides and reset rendered': "updateModuleSetting(module,'school','enabled'" in web and 'resetSchoolModule(module)' in web,
    'portal app access disabled by global or school policy': 'teacher_app' in portal_guard and 'schoolAppPolicy?.enabled === false' in portal_guard,
    'portal feature access disabled by global or school policy': 'globalFeature?.enabled === false || schoolFeature?.enabled === false' in portal_guard,
    'authenticated effective policy endpoint exposed for school UI': "@Get('effective')" in policy_controller and 'listSchoolModuleSettings' in policy_controller,
    'school admin web hides disabled or invisible modules': 'schoolModuleVisibility.students !== false' in web and 'schoolModuleVisibility.fees !== false' in web and 'schoolModuleVisibility.attendance !== false' in web,
}
for label, ok in checks.items(): print(('PASS' if ok else 'FAIL') + ' ' + label)
if not all(checks.values()): raise SystemExit(1)
