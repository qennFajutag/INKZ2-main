ALTER TABLE public.appointments
ADD COLUMN IF NOT EXISTS finished_image_url text;
