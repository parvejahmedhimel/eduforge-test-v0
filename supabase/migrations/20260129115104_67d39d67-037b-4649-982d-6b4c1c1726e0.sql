-- Create course_videos table for storing course video content
CREATE TABLE public.course_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  youtube_url TEXT NOT NULL,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  video_type TEXT NOT NULL DEFAULT 'recorded',
  is_all_units BOOLEAN DEFAULT FALSE,
  display_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.course_videos ENABLE ROW LEVEL SECURITY;

-- Admin/Moderator can manage all course videos
CREATE POLICY "Admin and moderator can manage course videos"
  ON public.course_videos FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

-- Enrolled students can view videos of their courses
CREATE POLICY "Enrolled students can view course videos"
  ON public.course_videos FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.enrollments 
      WHERE enrollments.user_id = auth.uid() 
      AND enrollments.course_id = course_videos.course_id
    )
  );

-- Create index for better performance
CREATE INDEX idx_course_videos_course_id ON public.course_videos(course_id);
CREATE INDEX idx_course_videos_subject_id ON public.course_videos(subject_id);

-- Create trigger for updating updated_at
CREATE TRIGGER update_course_videos_updated_at
  BEFORE UPDATE ON public.course_videos
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();