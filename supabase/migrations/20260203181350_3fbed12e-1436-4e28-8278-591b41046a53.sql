-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can submit to public forms" ON public.form_responses;
DROP POLICY IF EXISTS "Logged in users can submit to private forms" ON public.form_responses;

-- Create a simpler policy that just checks if the form exists and is public
-- Using a direct inline EXISTS without function call
CREATE POLICY "Anyone can submit to public forms"
ON public.form_responses
FOR INSERT
WITH CHECK (
  (SELECT is_active = true AND is_private = false 
   FROM public.forms 
   WHERE forms.id = form_id
   LIMIT 1)
);

-- Policy for logged-in users submitting to private forms  
CREATE POLICY "Logged in users can submit to private forms"
ON public.form_responses
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL
  AND (SELECT is_active = true AND is_private = true 
       FROM public.forms 
       WHERE forms.id = form_id
       LIMIT 1)
);