
-- Grant execute permission to anon and authenticated for form submission functions
GRANT EXECUTE ON FUNCTION public.is_public_active_form(uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.is_public_active_form(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_private_active_form(uuid) TO anon;
GRANT EXECUTE ON FUNCTION public.is_private_active_form(uuid) TO authenticated;
