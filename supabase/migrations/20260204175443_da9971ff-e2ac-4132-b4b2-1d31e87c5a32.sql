-- Drop the old restrictive policy
DROP POLICY IF EXISTS "Enrolled users can view exam questions" ON exam_questions;

-- Create new policy that checks both primary course AND exam_courses junction
CREATE POLICY "Enrolled users can view exam questions" ON exam_questions
FOR SELECT USING (
  -- User is admin/moderator
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role)
  OR
  -- User is enrolled in exam's primary course
  EXISTS (
    SELECT 1 FROM exams e
    JOIN enrollments en ON en.course_id = e.course_id
    WHERE e.id = exam_questions.exam_id AND en.user_id = auth.uid()
  )
  OR
  -- User is enrolled in a linked course via exam_courses junction
  EXISTS (
    SELECT 1 FROM exam_courses ec
    JOIN enrollments en ON en.course_id = ec.course_id
    WHERE ec.exam_id = exam_questions.exam_id AND en.user_id = auth.uid()
  )
);