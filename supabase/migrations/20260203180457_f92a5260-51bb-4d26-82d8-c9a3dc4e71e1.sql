-- Grant EXECUTE permission to anon and authenticated roles
GRANT EXECUTE ON FUNCTION public.can_submit_to_form(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_submit_to_private_form(uuid) TO anon, authenticated;