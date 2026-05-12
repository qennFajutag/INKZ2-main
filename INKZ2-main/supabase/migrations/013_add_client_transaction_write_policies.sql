-- Migration: 013_add_client_transaction_write_policies.sql
-- Allows authenticated clients to create and update their own payment records.

DROP POLICY IF EXISTS "Clients can create their own transactions" ON public.transactions;
CREATE POLICY "Clients can create their own transactions"
  ON public.transactions FOR INSERT
  WITH CHECK (auth.uid() = client_id);

DROP POLICY IF EXISTS "Clients can update their own transactions" ON public.transactions;
CREATE POLICY "Clients can update their own transactions"
  ON public.transactions FOR UPDATE
  USING (auth.uid() = client_id)
  WITH CHECK (auth.uid() = client_id);
