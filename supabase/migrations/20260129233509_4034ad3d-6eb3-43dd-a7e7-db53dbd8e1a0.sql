-- Insert community settings if not exists
INSERT INTO public.site_settings (key, value)
VALUES ('community', '{"url": ""}'::jsonb)
ON CONFLICT (key) DO NOTHING;