-- Migration: 003_create_tattoos.sql
-- Referenced by appointments.tattoo_id

CREATE TABLE IF NOT EXISTS public.tattoos (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL,
  description  TEXT,
  image_url    TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at   TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TRIGGER tattoos_updated_at
  BEFORE UPDATE ON public.tattoos
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.tattoos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view tattoos"
  ON public.tattoos FOR SELECT
  USING (TRUE);

CREATE POLICY "Managers can manage tattoos"
  ON public.tattoos FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'manager'
    )
  );
