-- Review the creating role before applying. It will own this function.
CREATE FUNCTION public.rls_auto_enable()
RETURNS event_trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $rls$
DECLARE
  target record;
BEGIN
  FOR target IN
    SELECT DISTINCT n.nspname, c.relname
    FROM pg_catalog.pg_event_trigger_ddl_commands() AS cmd
    JOIN pg_catalog.pg_class AS c ON c.oid = cmd.objid
    JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
    WHERE cmd.classid = 'pg_catalog.pg_class'::regclass
      AND cmd.command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND c.relkind IN ('r', 'p')
      AND n.nspname = 'public'
  LOOP
    -- Propagate errors so creation cannot silently succeed without RLS.
    EXECUTE pg_catalog.format(
      'ALTER TABLE ONLY %I.%I ENABLE ROW LEVEL SECURITY',
      target.nspname, target.relname
    );
  END LOOP;
END;
$rls$;

REVOKE EXECUTE ON FUNCTION public.rls_auto_enable()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE EVENT TRIGGER ensure_rls
  ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  EXECUTE FUNCTION public.rls_auto_enable();
