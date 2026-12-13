-- migrate:up
-- Permanently set search path to public (change applied to future sessions)
DO $$
BEGIN
  EXECUTE format(
    'ALTER DATABASE %I SET search_path TO public',
    current_database()
  );
END
$$;
-- Set search path for current session
SET search_path TO public;

-- migrate:down
DO $$
BEGIN
  EXECUTE format(
    'ALTER DATABASE %I RESET search_path',
    current_database()
  );
END
$$;
