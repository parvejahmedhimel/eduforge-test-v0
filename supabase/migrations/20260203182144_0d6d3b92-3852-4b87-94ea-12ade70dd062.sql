-- Create a security definer function to check if form is public and active
-- This bypasses RLS on forms table when checking from form_responses
CREATE OR REPLACE FUNCTION public.is_public_active_form(p_form_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.forms
    WHERE id = p_form_id
    AND is_active = true
    AND is_private = false
  )
$$;

-- Create a function for checking private form access
CREATE OR REPLACE FUNCTION public.is_private_active_form(p_form_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.forms
    WHERE id = p_form_id
    AND is_active = true
    AND is_private = true
  )
$$;

-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can submit to public forms" ON public.form_responses;
DROP POLICY IF EXISTS "Logged in users can submit to private forms" ON public.form_responses;

-- Create policy using security definer function
CREATE POLICY "Anyone can submit to public forms"
ON public.form_responses
FOR INSERT
WITH CHECK (public.is_public_active_form(form_id));

-- Policy for logged-in users submitting to private forms
CREATE POLICY "Logged in users can submit to private forms"
ON public.form_responses
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL
  AND public.is_private_active_form(form_id)
);