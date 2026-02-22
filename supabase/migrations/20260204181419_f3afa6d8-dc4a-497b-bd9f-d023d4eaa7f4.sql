-- Add RLS policy to allow viewing exam_attempts for leaderboard purposes
-- Users can view others' attempts when:
-- 1. They are admin/moderator
-- 2. The exam is live type AND (merit_public = true OR end_time has passed)

CREATE POLICY "Users can view leaderboard attempts" ON exam_attempts
FOR SELECT USING (
  -- Admin/moderator can always see
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role)
  OR
  -- For live exams: check if merit_public OR exam has ended
  EXISTS (
    SELECT 1 FROM exams e
    WHERE e.id = exam_attempts.exam_id
    AND e.exam_type = 'live'
    AND e.is_active = true
    AND (
      e.merit_public = true 
      OR (e.end_time IS NOT NULL AND e.end_time < now())
    )
  )
);