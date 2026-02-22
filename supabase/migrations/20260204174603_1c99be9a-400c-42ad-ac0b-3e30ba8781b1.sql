-- Clean up duplicate unsubmitted attempts for live-testtt exam
-- Keep only the most recent attempt per user
DO $$
DECLARE
  target_exam_id uuid := '3bb00597-4fd8-4347-acd2-e70e4e43e990';
BEGIN
  DELETE FROM exam_attempts 
  WHERE exam_id = target_exam_id
    AND is_submitted = false
    AND id NOT IN (
      SELECT DISTINCT ON (user_id) id
      FROM exam_attempts
      WHERE exam_id = target_exam_id AND is_submitted = false
      ORDER BY user_id, created_at DESC
    );
END $$