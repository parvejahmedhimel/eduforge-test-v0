-- Update exams RLS policy to check exam_courses junction table for enrolled users
DROP POLICY IF EXISTS "Users can view exams for enrolled courses" ON public.exams;

CREATE POLICY "Users can view exams for enrolled courses" 
ON public.exams 
FOR SELECT 
USING (
  -- Check direct course_id (backward compatibility)
  EXISTS (
    SELECT 1 FROM enrollments
    WHERE enrollments.user_id = auth.uid()
    AND enrollments.course_id = exams.course_id
  )
  OR
  -- Check via exam_courses junction table (new multi-course support)
  EXISTS (
    SELECT 1 FROM exam_courses ec
    JOIN enrollments en ON en.course_id = ec.course_id
    WHERE ec.exam_id = exams.id
    AND en.user_id = auth.uid()
  )
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'moderator'::app_role)
);