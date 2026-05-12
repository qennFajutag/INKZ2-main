-- Migration: 002_create_artists.sql
-- Artists are managed exclusively by the Manager (no login)

CREATE TABLE IF NOT EXISTS public.artists (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  bio             TEXT,
  specialty       TEXT,                          -- e.g. minimalist, realism, traditional
  availability    BOOLEAN DEFAULT TRUE,
  schedule        JSONB DEFAULT '{}'::JSONB,     -- { "monday": ["09:00","10:00",...], ... }
  gallery_images  JSONB DEFAULT '[]'::JSONB,     -- Array of public image URLs
  avatar_url      TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TRIGGER artists_updated_at
  BEFORE UPDATE ON public.artists
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable RLS
ALTER TABLE public.artists ENABLE ROW LEVEL SECURITY;

-- Anyone can view artists (public browsing)
CREATE POLICY "Public can view artists"
  ON public.artists FOR SELECT
  USING (TRUE);

-- Only managers can create/update/delete artists
CREATE POLICY "Managers can manage artists"
  ON public.artists FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'manager'
    )
  );
