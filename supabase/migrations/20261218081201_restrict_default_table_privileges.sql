-- DEC-DB-012: Only future tables created by postgres in public.
-- Remove default TRUNCATE, REFERENCES, TRIGGER and MAINTAIN grants
-- for anon, authenticated and service_role. Grant business access explicitly.
-- Preserve defaults for supabase_admin and other managed creator roles.
ALTER DEFAULT PRIVILEGES
    FOR ROLE postgres
    IN SCHEMA public
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
    ON TABLES
    FROM anon, authenticated, service_role;
