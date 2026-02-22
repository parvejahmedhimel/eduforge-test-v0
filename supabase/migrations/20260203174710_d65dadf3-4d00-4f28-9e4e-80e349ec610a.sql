-- Drop the existing restrictive INSERT policy
DROP POLICY IF EXISTS "Users can submit responses to forms" ON public.form_responses;

-- Create a new PERMISSIVE INSERT policy that allows:
-- 1. Anyone (including anonymous) to submit to public active forms
-- 2. Logged-in users to submit to private active forms
CREATE POLICY "Anyone can submit to public forms"
ON public.form_responses
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM forms
    WHERE forms.id = form_responses.form_id
    AND forms.is_active = true
    AND forms.is_private = false
  )
);

CREATE POLICY "Logged in users can submit to private forms"
ON public.form_responses
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM forms
    WHERE forms.id = form_responses.form_id
    AND forms.is_active = true
    AND forms.is_private = true
  )
);