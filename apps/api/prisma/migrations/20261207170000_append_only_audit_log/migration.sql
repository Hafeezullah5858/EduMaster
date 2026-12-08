CREATE OR REPLACE FUNCTION prevent_platform_audit_log_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'platform_audit_logs is append-only; UPDATE and DELETE are prohibited';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER platform_audit_logs_append_only
BEFORE UPDATE OR DELETE ON "platform_audit_logs"
FOR EACH ROW EXECUTE FUNCTION prevent_platform_audit_log_mutation();
