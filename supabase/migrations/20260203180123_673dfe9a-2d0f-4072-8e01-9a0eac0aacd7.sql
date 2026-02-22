-- Create a security definer function to check if a form allows public submissions
CREATE OR REPLACE FUNCTION public.can_submit_to_form(form_uuid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM forms
    WHERE id = form_uuid
    AND is_active = true
    AND is_private = false
  )
$$;

-- Create a security definer function to check if a form allows private submissions (logged in users only)
CREATE OR REPLACE FUNCTION public.can_submit_to_private_form(form_uuid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM forms
    WHERE id = form_uuid
    AND is_active = true
    AND is_private = true
  )
$$;

-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can submit to public forms" ON public.form_responses;
DROP POLICY IF EXISTS "Logged in users can submit to private forms" ON public.form_responses;

-- Recreate policies using security definer functions
CREATE POLICY "Anyone can submit to public forms"
ON public.form_responses
FOR INSERT
WITH CHECK (public.can_submit_to_form(form_id));

CREATE POLICY "Logged in users can submit to private forms"
ON public.form_responses
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL
  AND public.can_submit_to_private_form(form_id)
);