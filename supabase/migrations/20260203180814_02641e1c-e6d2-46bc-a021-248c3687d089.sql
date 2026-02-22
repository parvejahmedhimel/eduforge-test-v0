-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can submit to public forms" ON public.form_responses;
DROP POLICY IF EXISTS "Logged in users can submit to private forms" ON public.form_responses;

-- Recreate policies with fully qualified function names
CREATE POLICY "Anyone can submit to public forms"
ON public.form_responses
FOR INSERT
WITH CHECK (public.can_submit_to_form(form_id) = true);

CREATE POLICY "Logged in users can submit to private forms"
ON public.form_responses
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL
  AND public.can_submit_to_private_form(form_id) = true
);