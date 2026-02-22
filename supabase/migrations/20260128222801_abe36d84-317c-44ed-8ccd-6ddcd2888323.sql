-- Drop the unique constraint on method column to allow multiple payment methods per course
-- This is needed because we want to have course-specific payment settings with the same method type
ALTER TABLE public.payment_settings DROP CONSTRAINT IF EXISTS payment_settings_method_key;

-- Add a composite unique constraint on method + course_id + payment_type to prevent exact duplicates
-- This allows same method for different courses but prevents duplicate entries for the same course
CREATE UNIQUE INDEX IF NOT EXISTS payment_settings_unique_method_course 
ON public.payment_settings (method, COALESCE(course_id, '00000000-0000-0000-0000-000000000000'::uuid), payment_type);