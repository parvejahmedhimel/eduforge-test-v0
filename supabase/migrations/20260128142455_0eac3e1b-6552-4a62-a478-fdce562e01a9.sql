-- Add question_bank_access column to courses table
ALTER TABLE public.courses 
ADD COLUMN question_bank_access boolean DEFAULT false;

-- Add comment for clarity
COMMENT ON COLUMN public.courses.question_bank_access IS 'Whether enrolled users can access the question bank for this course';