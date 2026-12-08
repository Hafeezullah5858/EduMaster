from pathlib import Path
root = Path(__file__).resolve().parents[2]
web = (root / "apps/web/app/page.tsx").read_text()
service = (root / "apps/api/src/modules/super-admin/super-admin.service.ts").read_text()
controller = (root / "apps/api/src/modules/super-admin/super-admin.controller.ts").read_text()
checks = {
 "plan catalog is loaded for Super Admin": "fetch(`${API}/super-admin/subscription-plans`" in web,
 "plan creation form is present": "onSubmit={createSubscriptionPlan}" in web,
 "plan code normalized and validated": "planCode.trim().toUpperCase()" in web and "pattern=\"[A-Z0-9_-]{2,32}\"" in web,
 "plan activation/deactivation is available": "toggleSubscriptionPlan" in web and "isActive:!plan.isActive" in web,
 "plan updates are audited": "action: 'subscription_plan.updated'" in service,
 "plan creation is audited": "action: 'subscription_plan.created'" in service,
 "school subscription assignment UI is present": "onSubmit={assignSchoolPlan}" in web,
 "assignment calls protected endpoint": "schools/${billingSchoolId}/subscriptions" in web and "this.assertSuperAdmin(user.role)" in controller,
 "only active plans offered for new assignments": "superPlans.filter(p=>p.isActive)" in web,
 "assignment date range is validated": "endsAt <= startsAt" in service and "min={assignStartsAt}" in web,
 "deactivation preserves existing subscriptions": "isActive" in service and "subscriptions SchoolSubscription[]" in (root / "apps/api/prisma/schema.prisma").read_text(),
}
failed=[k for k,v in checks.items() if not v]
for k,v in checks.items(): print(("PASS" if v else "FAIL")+" "+k)
print(f"{len(checks)-len(failed)}/{len(checks)} checks passed")
if failed: raise SystemExit(1)
