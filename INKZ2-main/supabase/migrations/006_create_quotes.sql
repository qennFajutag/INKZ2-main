-- Migration: 006_create_quotes.sql
-- Core table for the inquiry-to-booking pipeline (Quote-Based Pricing flow)

CREATE TYPE quote_status AS ENUM (
  'pending',    -- Client submitted inquiry, awaiting manager review
  'quoted',     -- Manager sent a formal quote
  'deposit_paid', -- Client paid deposit, awaiting manager acceptance
  'confirmed',  -- Manager accepted booking and appointment was created
  'declined',   -- Client declined the quote
  'expired'     -- 72-hour window passed with no response
);

CREATE TABLE IF NOT EXISTS public.quotes (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id             UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  artist_id             UUID NOT NULL REFERENCES public.artists(id) ON DELETE RESTRICT,
  -- Inquiry fields (submitted by client)
  design_description    TEXT NOT NULL,
  reference_image_url   TEXT,
  placement             TEXT NOT NULL,           -- e.g. forearm, wrist, back
  size                  TEXT NOT NULL,           -- e.g. small (5cm), large (15cm)
  preferred_date        DATE,
  -- Quote fields (set by manager)
  quoted_price          NUMERIC(10,2),
  deposit_amount        NUMERIC(10,2),
  manager_notes         TEXT,
  -- Status
  status                quote_status NOT NULL DEFAULT 'pending',
  expires_at            TIMESTAMPTZ,             -- Set when status = 'quoted' (+72 hrs)
  -- Link to appointment (set after deposit paid)
  appointment_id        UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at            TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TRIGGER quotes_updated_at
  BEFORE UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Index for fast status dashboard queries
CREATE INDEX idx_quotes_status ON public.quotes(status);
CREATE INDEX idx_quotes_client_id ON public.quotes(client_id);
CREATE INDEX idx_quotes_artist_id ON public.quotes(artist_id);
CREATE INDEX idx_quotes_expires_at ON public.quotes(expires_at);

-- Enable RLS
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;

-- Client can view their own quotes
CREATE POLICY "Clients can view their own quotes"
  ON public.quotes FOR SELECT
  USING (auth.uid() = client_id);

-- Client can submit a new inquiry
CREATE POLICY "Clients can submit inquiries"
  ON public.quotes FOR INSERT
  WITH CHECK (auth.uid() = client_id);

-- Client can accept/decline (update status only)
CREATE POLICY "Clients can respond to quotes"
  ON public.quotes FOR UPDATE
  USING (
    auth.uid() = client_id
    AND status = 'quoted'
  )
  WITH CHECK (status IN ('deposit_paid', 'declined'));

-- Managers have full access
CREATE POLICY "Managers have full access to quotes"
  ON public.quotes FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'manager'
    )
  );
