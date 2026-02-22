-- Grant SELECT permission on forms table to anon role
-- This is required because the RLS policy on form_responses
-- needs to read from forms table to verify if the form is public/active
GRANT SELECT ON public.forms TO anon;

-- Also grant SELECT on form_fields so the form can load properly
GRANT SELECT ON public.form_fields TO anon;