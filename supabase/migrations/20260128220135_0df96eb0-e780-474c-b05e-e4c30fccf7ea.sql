-- Create exam_courses junction table for many-to-many relationship
CREATE TABLE IF NOT EXISTS public.exam_courses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(exam_id, course_id)
);

-- Enable RLS
ALTER TABLE public.exam_courses ENABLE ROW LEVEL SECURITY;

-- RLS policies for exam_courses
CREATE POLICY "Exam courses are viewable by enrolled users"
ON public.exam_courses
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.enrollments e
    WHERE e.course_id = exam_courses.course_id
    AND e.user_id = auth.uid()
  )
);

CREATE POLICY "Admins can manage exam courses"
ON public.exam_courses
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
    AND ur.role IN ('admin', 'moderator')
  )
);

-- Migrate existing exams to the new table (copy current course_id to exam_courses)
INSERT INTO public.exam_courses (exam_id, course_id)
SELECT id, course_id FROM public.exams
ON CONFLICT (exam_id, course_id) DO NOTHING;