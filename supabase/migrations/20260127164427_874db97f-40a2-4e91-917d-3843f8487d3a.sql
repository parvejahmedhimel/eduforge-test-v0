-- Add youtube_video_url column to courses table for promotional videos
ALTER TABLE public.courses 
ADD COLUMN youtube_video_url TEXT DEFAULT NULL;