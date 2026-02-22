-- Add custom_method_name column to payment_settings for "other" methods
ALTER TABLE public.payment_settings 
ADD COLUMN IF NOT EXISTS custom_method_name TEXT;

-- Add course_id column to payment_settings (nullable = global setting)
ALTER TABLE public.payment_settings 
ADD COLUMN IF NOT EXISTS course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE;

-- Add index for faster course-specific lookups
CREATE INDEX IF NOT EXISTS idx_payment_settings_course_id ON public.payment_settings(course_id);

-- Update RLS policies to allow viewing course-specific settings
DROP POLICY IF EXISTS "Anyone can view active payment settings" ON public.payment_settings;
CREATE POLICY "Anyone can view active payment settings" 
ON public.payment_settings 
FOR SELECT 
USING (is_active = true);

-- Admins can manage all payment settings
DROP POLICY IF EXISTS "Admins can manage payment settings" ON public.payment_settings;
CREATE POLICY "Admins can manage payment settings" 
ON public.payment_settings 
FOR ALL 
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));