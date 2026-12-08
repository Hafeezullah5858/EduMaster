from pathlib import Path
root = Path(__file__).resolve().parents[2]
schema = (root / 'apps/api/prisma/schema.prisma').read_text()
service = (root / 'apps/api/src/modules/super-admin/super-admin.service.ts').read_text()
controller = (root / 'apps/api/src/modules/super-admin/super-admin.controller.ts').read_text()
migration = (root / 'apps/api/prisma/migrations/20261207090000_super_admin_module_controls/migration.sql').read_text()
checks = [
    ('platform module settings model', 'model PlatformModuleSetting' in schema),
    ('school module overrides model', 'model SchoolModuleSetting' in schema),
    ('school relation', 'moduleSettings SchoolModuleSetting[]' in schema),
    ('global catalog is explicit', "{ key: 'students'" in service and "{ key: 'parent_app'" in service),
    ('global settings listing', 'listPlatformModuleSettings' in service),
    ('global settings upsert', 'platformModuleSetting.upsert' in service),
    ('school settings listing', 'listSchoolModuleSettings' in service),
    ('school override upsert', 'schoolModuleSetting.upsert' in service),
    ('effective access combines global and local', 'const enabled = (global?.enabled ?? true) && (local?.enabled ?? true)' in service and 'const visible = (global?.visible ?? true) && (local?.visible ?? true)' in service),
    ('override reset supported', 'resetSchoolModuleSetting' in service and 'schoolModuleSetting.deleteMany' in service),
    ('global changes audited', "platform_module.setting.updated" in service),
    ('school changes audited', "school_module.setting.updated" in service and "school_module.setting.reset" in service),
    ('global routes protected', "@Patch('module-settings/:moduleKey')" in controller and "@Get('module-settings')" in controller),
    ('school routes protected', "@Patch('schools/:id/module-settings/:moduleKey')" in controller and "@Patch('schools/:id/module-settings/:moduleKey/reset')" in controller),
    ('migration creates both tables', 'CREATE TABLE "platform_module_settings"' in migration and 'CREATE TABLE "school_module_settings"' in migration),
    ('school override unique constraint', 'school_module_settings_schoolId_moduleKey_key' in migration),
]
for name, ok in checks:
    print(('PASS' if ok else 'FAIL') + ': ' + name)
failed = [name for name, ok in checks if not ok]
print(f'{len(checks)-len(failed)}/{len(checks)} checks passed')
if failed:
    raise SystemExit(1)
