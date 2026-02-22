-- Add PWA settings to site_settings table
INSERT INTO public.site_settings (key, value)
VALUES ('pwa', '{
  "app_name": "EduForge - শিক্ষা প্ল্যাটফর্ম",
  "short_name": "EduForge",
  "icon_192_url": "/icon-192.png",
  "icon_512_url": "/icon-512.png",
  "theme_color": "#8b5cf6",
  "background_color": "#09090b"
}'::jsonb)
ON CONFLICT (key) DO NOTHING;