-- Allow moderators to view all payments (for dashboard stats and payment verification)
DROP POLICY IF EXISTS "Admins can view all payments" ON public.payments;
CREATE POLICY "Admins and moderators can view all payments" 
ON public.payments FOR SELECT TO authenticated 
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'moderator'::app_role) OR 
  auth.uid() = user_id
);

-- Allow moderators to update payments (for payment verification)
DROP POLICY IF EXISTS "Admins can update payments" ON public.payments;
CREATE POLICY "Admins and moderators can update payments" 
ON public.payments FOR UPDATE TO authenticated 
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'moderator'::app_role)
);

-- Allow moderators to view all profiles (for personalized notifications)
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins and moderators can view all profiles" 
ON public.profiles FOR SELECT TO authenticated 
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'moderator'::app_role) OR 
  auth.uid() = user_id
);