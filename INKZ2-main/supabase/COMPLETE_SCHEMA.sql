-- Inkzomia Connect — run ONCE in Supabase Dashboard → SQL Editor (empty / new project).
-- Order: 001 → 007. If any step errors, fix that step only; do not re-run ENUM creation blindly.

-- ═══════════════════════════════════════════════════════════════════════════
-- 001 clients
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.clients (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  phone       TEXT,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS clients_updated_at ON public.clients;
CREATE TRIGGER clients_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Clients can view their own profile" ON public.clients;
CREATE POLICY "Clients can view their own profile"
  ON public.clients FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Clients can update their own profile" ON public.clients;
CREATE POLICY "Clients can update their own profile"
  ON public.clients FOR UPDATE
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Managers can view all clients" ON public.clients;
CREATE POLICY "Managers can view all clients"
  ON public.clients FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'manager'
    )
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 002 artists
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.artists (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  bio             TEXT,
  specialty       TEXT,
  availability    BOOLEAN DEFAULT TRUE,
  schedule        JSONB DEFAULT '{}'::JSONB,
  gallery_images  JSONB DEFAULT '[]'::JSONB,
  avatar_url      TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

DROP TRIGGER IF EXISTS artists_updated_at ON public.artists;
CREATE TRIGGER artists_updated_at
  BEFORE UPDATE ON public.artists
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.artists ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view artists" ON public.artists;
CREATE POLICY "Public can view artists"
  ON public.artists FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Managers can manage artists" ON public.artists;
CREATE POLICY "Managers can manage artists"
  ON public.artists FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'manager'
    )
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 003 tattoos
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.tattoos (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL,
  description  TEXT,
  image_url    TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at   TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

DROP TRIGGER IF EXISTS tattoos_updated_at ON public.tattoos;
CREATE TRIGGER tattoos_updated_at
  BEFORE UPDATE ON public.tattoos
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.tattoos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view tattoos" ON public.tattoos;
CREATE POLICY "Public can view tattoos"
  ON public.tattoos FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Managers can manage tattoos" ON public.tattoos;
CREATE POLICY "Managers can manage tattoos"
  ON public.tattoos FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'manager'
    )
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 004 appointments
-- ═══════════════════════════════════════════════════════════════════════════

DO $$ BEGIN
  CREATE TYPE appointment_status AS ENUM (
    'scheduled', 'completed', 'cancelled', 'no_show', 'rescheduled'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.appointments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id     UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  artist_id     UUID NOT NULL REFERENCES public.artists(id) ON DELETE RESTRICT,
  tattoo_id     UUID REFERENCES public.tattoos(id) ON DELETE SET NULL,
  date          DATE NOT NULL,
  time          TIME NOT NULL,
  status        appointment_status NOT NULL DEFAULT 'scheduled',
  notes         TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at    TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

DROP TRIGGER IF EXISTS appointments_updated_at ON public.appointments;
CREATE TRIGGER appointments_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_appointments_client_id ON public.appointments(client_id);
CREATE INDEX IF NOT EXISTS idx_appointments_artist_id ON public.appointments(artist_id);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON public.appointments(date);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON public.appointments(status);

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Clients can view their own appointments" ON public.appointments;
CREATE POLICY "Clients can view their own appointments"
  ON public.appointments FOR SELECT
  USING (auth.uid() = client_id);

DROP POLICY IF EXISTS "Managers have full access to appointments" ON public.appointments;
CREATE POLICY "Managers have full access to appointments"
  ON public.appointments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'manager'
    )
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 005 transactions
-- ═══════════════════════════════════════════════════════════════════════════

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM (
    'pending', 'deposit_paid', 'fully_paid', 'failed', 'refunded'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE payment_method AS ENUM (
    'gcash', 'dragonpay', 'cash'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.transactions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id         UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  appointment_id    UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
  amount            NUMERIC(10,2) NOT NULL,
  payment_method    payment_method NOT NULL,
  status            payment_status NOT NULL DEFAULT 'pending',
  transaction_id    TEXT UNIQUE,
  gateway_response  JSONB,
  created_at        TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at        TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

DROP TRIGGER IF EXISTS transactions_updated_at ON public.transactions;
CREATE TRIGGER transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_transactions_client_id ON public.transactions(client_id);
CREATE INDEX IF NOT EXISTS idx_transactions_appointment_id ON public.transactions(appointment_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON public.transactions(status);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Clients can view their own transactions" ON public.transactions;
CREATE POLICY "Clients can view their own transactions"
  ON public.transactions FOR SELECT
  USING (auth.uid() = client_id);

DROP POLICY IF EXISTS "Managers have full access to transactions" ON public.transactions;
CREATE POLICY "Managers have full access to transactions"
  ON public.transactions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'manager'
    )
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 006 quotes
-- ═══════════════════════════════════════════════════════════════════════════

DO $$ BEGIN
  CREATE TYPE quote_status AS ENUM (
    'pending', 'quoted', 'accepted', 'declined', 'expired'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.quotes (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id             UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  artist_id             UUID NOT NULL REFERENCES public.artists(id) ON DELETE RESTRICT,
  design_description    TEXT NOT NULL,
  reference_image_url   TEXT,
  placement             TEXT NOT NULL,
  size                  TEXT NOT NULL,
  preferred_date        DATE,
  quoted_price          NUMERIC(10,2),
  deposit_amount        NUMERIC(10,2),
  manager_notes         TEXT,
  status                quote_status NOT NULL DEFAULT 'pending',
  expires_at            TIMESTAMPTZ,
  appointment_id        UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at            TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

DROP TRIGGER IF EXISTS quotes_updated_at ON public.quotes;
CREATE TRIGGER quotes_updated_at
  BEFORE UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_quotes_status ON public.quotes(status);
CREATE INDEX IF NOT EXISTS idx_quotes_client_id ON public.quotes(client_id);
CREATE INDEX IF NOT EXISTS idx_quotes_artist_id ON public.quotes(artist_id);
CREATE INDEX IF NOT EXISTS idx_quotes_expires_at ON public.quotes(expires_at);

ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Clients can view their own quotes" ON public.quotes;
CREATE POLICY "Clients can view their own quotes"
  ON public.quotes FOR SELECT
  USING (auth.uid() = client_id);

DROP POLICY IF EXISTS "Clients can submit inquiries" ON public.quotes;
CREATE POLICY "Clients can submit inquiries"
  ON public.quotes FOR INSERT
  WITH CHECK (auth.uid() = client_id);

DROP POLICY IF EXISTS "Clients can respond to quotes" ON public.quotes;
CREATE POLICY "Clients can respond to quotes"
  ON public.quotes FOR UPDATE
  USING (
    auth.uid() = client_id
    AND status = 'quoted'
  )
  WITH CHECK (status IN ('accepted', 'declined'));

DROP POLICY IF EXISTS "Managers have full access to quotes" ON public.quotes;
CREATE POLICY "Managers have full access to quotes"
  ON public.quotes FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'manager'
    )
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 007 auth → clients sync
-- ═══════════════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "Clients can insert own profile" ON public.clients;
CREATE POLICY "Clients can insert own profile"
  ON public.clients FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(NEW.raw_user_meta_data->>'role', 'client') = 'manager' THEN
    RETURN NEW;
  END IF;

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

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();
