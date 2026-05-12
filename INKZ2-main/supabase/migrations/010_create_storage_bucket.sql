-- Storage bucket for artist galleries, client references, skin photos, and tattoo designs.

INSERT INTO storage.buckets (id, name, public)
VALUES ('inkzomia-assets', 'inkzomia-assets', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view inkzomia assets" ON storage.objects;
CREATE POLICY "Public can view inkzomia assets"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'inkzomia-assets');

DROP POLICY IF EXISTS "Authenticated users can upload inkzomia assets" ON storage.objects;
CREATE POLICY "Authenticated users can upload inkzomia assets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'inkzomia-assets');

DROP POLICY IF EXISTS "Authenticated users can update inkzomia assets" ON storage.objects;
CREATE POLICY "Authenticated users can update inkzomia assets"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'inkzomia-assets')
  WITH CHECK (bucket_id = 'inkzomia-assets');

DROP POLICY IF EXISTS "Authenticated users can delete inkzomia assets" ON storage.objects;
CREATE POLICY "Authenticated users can delete inkzomia assets"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'inkzomia-assets');
