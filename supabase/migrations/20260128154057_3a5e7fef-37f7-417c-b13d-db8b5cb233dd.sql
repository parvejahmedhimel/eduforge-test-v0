-- Create site_settings table for storing all website configuration
CREATE TABLE public.site_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key text NOT NULL UNIQUE,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- Anyone can read settings
CREATE POLICY "Anyone can view site settings"
ON public.site_settings
FOR SELECT
USING (true);

-- Only admins can manage settings
CREATE POLICY "Admins can manage site settings"
ON public.site_settings
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create trigger for updated_at
CREATE TRIGGER update_site_settings_updated_at
BEFORE UPDATE ON public.site_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default settings
INSERT INTO public.site_settings (key, value) VALUES
('general', '{
  "site_name": "EduForge",
  "site_description": "HSC থেকে বিশ্ববিদ্যালয় ভর্তি পর্যন্ত সেরা শিক্ষা প্ল্যাটফর্ম",
  "logo_url": "",
  "favicon_url": ""
}'::jsonb),
('stats', '{
  "students": "১০,০০০+",
  "courses": "৫০+",
  "success_rate": "৯৫%",
  "mentors": "২০০+"
}'::jsonb),
('contact', '{
  "phone": "+880 1XXX-XXXXXX",
  "email": "support@eduplatform.com",
  "whatsapp": "+880 1XXX-XXXXXX",
  "address": "ঢাকা, বাংলাদেশ",
  "facebook": "",
  "youtube": "",
  "instagram": ""
}'::jsonb),
('footer', '{
  "brand_name": "EduPlatform",
  "brand_description": "বাংলাদেশের সেরা অনলাইন শিক্ষা প্ল্যাটফর্ম। আমাদের সাথে শিখুন এবং সফল হন।",
  "copyright_text": "সর্বস্বত্ব সংরক্ষিত।"
}'::jsonb),
('meta', '{
  "og_title": "EduForge - শিক্ষা প্ল্যাটফর্ম",
  "og_description": "HSC থেকে বিশ্ববিদ্যালয় ভর্তি পর্যন্ত সেরা শিক্ষা প্ল্যাটফর্ম",
  "twitter_site": "@EduForge"
}'::jsonb);