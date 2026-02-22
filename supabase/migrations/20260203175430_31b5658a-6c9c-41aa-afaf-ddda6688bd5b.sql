-- Add INSERT policy for enrollments - allow users to insert their own enrollments
-- This is needed for free course access
CREATE POLICY "Users can enroll themselves"
ON public.enrollments
FOR INSERT
WITH CHECK (auth.uid() = user_id);