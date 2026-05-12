-- Migration: 009_create_managers_and_auth_sync.sql
-- Separates manager records from clients in the database.
-- Managers are stored in public.managers (not public.clients).

CREATE TABLE IF NOT EXISTS public.managers (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  phone       TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

DROP TRIGGER IF EXISTS managers_updated_at ON public.managers;
CREATE TRIGGER managers_updated_at
  BEFORE UPDATE ON public.managers
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.managers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Managers can view their own profile" ON public.managers;
CREATE POLICY "Managers can view their own profile"
  ON public.managers FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Managers can update their own profile" ON public.managers;
CREATE POLICY "Managers can update their own profile"
  ON public.managers FOR UPDATE
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Managers can view all managers" ON public.managers;
CREATE POLICY "Managers can view all managers"
  ON public.managers FOR SELECT
  USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'manager');

DROP POLICY IF EXISTS "Managers can insert own profile" ON public.managers;
CREATE POLICY "Managers can insert own profile"
  ON public.managers FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Update auth signup sync function:
-- - manager role -> upsert into public.managers
-- - client/default -> upsert into public.clients
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(NEW.raw_user_meta_data->>'role', 'client') = 'manager' THEN
    INSERT INTO public.managers (id, name, email, phone)
    VALUES (
      NEW.id,
      COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''), 'Manager'),
      COALESCE(NEW.email, ''),
      NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '')
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      email = EXCLUDED.email,
      phone = COALESCE(EXCLUDED.phone, public.managers.phone);
  ELSE
    INSERT INTO public.clients (id, name, email, phone)
    VALUES (
      NEW.id,
      COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''), 'Client'),
      COALESCE(NEW.email, ''),
      NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '')
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      email = EXCLUDED.email,
      phone = COALESCE(EXCLUDED.phone, public.clients.phone);
  END IF;

  RETURN NEW;
END;
$$;

