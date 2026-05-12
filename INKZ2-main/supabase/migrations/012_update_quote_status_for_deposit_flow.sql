-- Migration: 012_update_quote_status_for_deposit_flow.sql
-- Extends the quote lifecycle for deposit gating and manager confirmation.

ALTER TYPE public.quote_status ADD VALUE IF NOT EXISTS 'deposit_paid';
ALTER TYPE public.quote_status ADD VALUE IF NOT EXISTS 'confirmed';

-- Older installs may still have "accepted" rows from the previous flow.
-- Normalize them to the new manager-confirmed state.
UPDATE public.quotes
SET status = 'confirmed'
WHERE status::text = 'accepted';

-- Client-side payment simulation now updates quoted requests to deposit_paid.
DROP POLICY IF EXISTS "Clients can respond to quotes" ON public.quotes;

CREATE POLICY "Clients can respond to quotes"
  ON public.quotes FOR UPDATE
  USING (
    auth.uid() = client_id
    AND status = 'quoted'
  )
  WITH CHECK (status IN ('deposit_paid', 'declined'));
