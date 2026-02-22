-- Fix the overly permissive RLS policy
DROP POLICY IF EXISTS "Service role can insert notifications" ON public.user_notifications;

-- Create proper policy for admins only (service role bypasses RLS anyway)
CREATE POLICY "Moderators can insert notifications"
ON public.user_notifications FOR INSERT
WITH CHECK (has_role(auth.uid(), 'moderator'::app_role));