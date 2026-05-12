CREATE TABLE IF NOT EXISTS public.tattoo_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL CHECK (category IN ('Minimalist', 'Small', 'Medium', 'Large', 'Sleeve/Full')),
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.tattoo_recommendations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view tattoo recommendations" ON public.tattoo_recommendations;
CREATE POLICY "Public can view tattoo recommendations"
  ON public.tattoo_recommendations FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert tattoo recommendations" ON public.tattoo_recommendations;
CREATE POLICY "Authenticated users can insert tattoo recommendations"
  ON public.tattoo_recommendations FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users can update tattoo recommendations" ON public.tattoo_recommendations;
CREATE POLICY "Authenticated users can update tattoo recommendations"
  ON public.tattoo_recommendations FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users can delete tattoo recommendations" ON public.tattoo_recommendations;
CREATE POLICY "Authenticated users can delete tattoo recommendations"
  ON public.tattoo_recommendations FOR DELETE
  TO authenticated
  USING (true);
