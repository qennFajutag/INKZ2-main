-- Migration: 005_create_transactions.sql

CREATE TYPE payment_status AS ENUM (
  'pending',
  'deposit_paid',
  'fully_paid',
  'failed',
  'refunded'
);

CREATE TYPE payment_method AS ENUM (
  'gcash',
  'dragonpay',
  'cash'
);

CREATE TABLE IF NOT EXISTS public.transactions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id         UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  appointment_id    UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
  amount            NUMERIC(10,2) NOT NULL,
  payment_method    payment_method NOT NULL,
  status            payment_status NOT NULL DEFAULT 'pending',
  transaction_id    TEXT UNIQUE,                -- External gateway reference (Dragonpay/GCash)
  gateway_response  JSONB,                      -- Raw callback payload stored for audit
  created_at        TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at        TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TRIGGER transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX idx_transactions_client_id ON public.transactions(client_id);
CREATE INDEX idx_transactions_appointment_id ON public.transactions(appointment_id);
CREATE INDEX idx_transactions_status ON public.transactions(status);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clients can view their own transactions"
  ON public.transactions FOR SELECT
  USING (auth.uid() = client_id);

CREATE POLICY "Clients can create their own transactions"
  ON public.transactions FOR INSERT
  WITH CHECK (auth.uid() = client_id);

CREATE POLICY "Clients can update their own transactions"
  ON public.transactions FOR UPDATE
  USING (auth.uid() = client_id)
  WITH CHECK (auth.uid() = client_id);

CREATE POLICY "Managers have full access to transactions"
  ON public.transactions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'manager'
    )
  );
