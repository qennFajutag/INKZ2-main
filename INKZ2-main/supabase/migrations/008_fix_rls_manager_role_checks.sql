-- Migration: 008_fix_rls_manager_role_checks.sql
-- Fixes RLS policies that query auth.users (permission denied for anon/authenticated).
-- Uses JWT claims instead: auth.jwt() -> 'user_metadata' ->> 'role' = 'manager'

-- clients
DROP POLICY IF EXISTS "Managers can view all clients" ON public.clients;
CREATE POLICY "Managers can view all clients"
  ON public.clients FOR SELECT
  USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'manager');

-- artists
DROP POLICY IF EXISTS "Managers can manage artists" ON public.artists;
CREATE POLICY "Managers can manage artists"
  ON public.artists FOR ALL
  USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'manager');

-- tattoos
DROP POLICY IF EXISTS "Managers can manage tattoos" ON public.tattoos;
CREATE POLICY "Managers can manage tattoos"
  ON public.tattoos FOR ALL
  USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'manager');

-- appointments
DROP POLICY IF EXISTS "Managers have full access to appointments" ON public.appointments;
CREATE POLICY "Managers have full access to appointments"
  ON public.appointments FOR ALL
  USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'manager');

-- transactions
DROP POLICY IF EXISTS "Managers have full access to transactions" ON public.transactions;
CREATE POLICY "Managers have full access to transactions"
  ON public.transactions FOR ALL
  USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'manager');

-- quotes
DROP POLICY IF EXISTS "Managers have full access to quotes" ON public.quotes;
CREATE POLICY "Managers have full access to quotes"
  ON public.quotes FOR ALL
  USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'manager');

