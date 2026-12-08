-- Close tenant-integrity gaps for tables added after the original guard migration.
-- These triggers complement the existing API-level school scoping.

CREATE TRIGGER tenant_guard_manual_subscription_payments
BEFORE INSERT OR UPDATE ON manual_subscription_payments
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference(
  'schools', 'schoolId', 'school_subscriptions', 'subscriptionId'
);

CREATE TRIGGER tenant_guard_admission_applications
BEFORE INSERT OR UPDATE ON admission_applications
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference(
  'schools', 'schoolId', 'school_classes', 'requestedClassId', 'students', 'studentId'
);

CREATE TRIGGER tenant_guard_school_module_settings
BEFORE INSERT OR UPDATE ON school_module_settings
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId');

CREATE TRIGGER tenant_guard_platform_announcements
BEFORE INSERT OR UPDATE ON platform_announcements
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId');

CREATE TRIGGER tenant_guard_support_tickets
BEFORE INSERT OR UPDATE ON support_tickets
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId');

CREATE TRIGGER tenant_guard_platform_operational_alerts
BEFORE INSERT OR UPDATE ON platform_operational_alerts
FOR EACH ROW EXECUTE FUNCTION edumaster_assert_same_school_reference('schools', 'schoolId');

-- Tenant ownership must not be reassigned after a row has been created.
DO $$
DECLARE
  tenant_table text;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY[
    'manual_subscription_payments', 'admission_applications',
    'school_module_settings', 'platform_announcements', 'support_tickets',
    'platform_operational_alerts', 'parent_teacher_messages'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER tenant_school_id_immutable BEFORE UPDATE OF "schoolId" ON %I FOR EACH ROW EXECUTE FUNCTION edumaster_prevent_school_id_change()',
      tenant_table
    );
  END LOOP;
END;
$$;
