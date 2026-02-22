-- Fix 1: Restrict payments access - only admins can view/update all payments
DROP POLICY IF EXISTS "Admins and moderators can view all payments" ON public.payments;
DROP POLICY IF EXISTS "Admins and moderators can update payments" ON public.payments;

-- Only admins can view all payments, users can view their own
CREATE POLICY "Admins can view all payments"
ON public.payments FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR auth.uid() = user_id);

-- Only admins can update payments
CREATE POLICY "Admins can update payments"
ON public.payments FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Fix 2: Restrict profiles access - remove moderator access to sensitive data
DROP POLICY IF EXISTS "Admins and moderators can view all profiles" ON public.profiles;

-- Create a limited view for moderators (without sensitive data like email, phone)
CREATE OR REPLACE VIEW public.profiles_limited
WITH (security_invoker = on) AS
SELECT 
  id,
  user_id,
  full_name,
  roll_number,
  unicode_id,
  class,
  profile_photo_url,
  is_banned,
  ban_reason,
  banned_at,
  created_at,
  updated_at
FROM public.profiles;

-- Grant access to the view
GRANT SELECT ON public.profiles_limited TO authenticated;

-- Create new policy: Only admins can view all profiles with sensitive data
CREATE POLICY "Admins can view all profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR auth.uid() = user_id);

-- Moderators can view limited profile data through the view
-- They need base table access for their own profile only
-- The view will handle the rest