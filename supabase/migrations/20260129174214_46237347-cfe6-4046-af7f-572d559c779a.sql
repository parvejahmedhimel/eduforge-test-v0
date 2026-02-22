-- Add pdf_url column to course_videos for linking PDF resources
ALTER TABLE public.course_videos
ADD COLUMN pdf_url TEXT DEFAULT NULL;