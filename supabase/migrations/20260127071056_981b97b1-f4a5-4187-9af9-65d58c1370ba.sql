-- Add time tracking per question and skipped count to exam_attempts
ALTER TABLE public.exam_attempts 
ADD COLUMN IF NOT EXISTS time_per_question JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS skipped_count INTEGER DEFAULT 0;