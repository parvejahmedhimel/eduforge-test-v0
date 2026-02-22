-- Add is_replacement column to test_exam_config to distinguish optional vs replacement subjects
ALTER TABLE public.test_exam_config 
ADD COLUMN is_replacement BOOLEAN NOT NULL DEFAULT false;