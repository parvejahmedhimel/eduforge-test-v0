-- Add image_url column to questions table for question images
ALTER TABLE public.questions 
ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Add comment for clarity
COMMENT ON COLUMN public.questions.image_url IS 'URL of the image associated with this question';