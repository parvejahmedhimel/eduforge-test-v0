-- Allow all authenticated users to view profiles (needed for leaderboard, merit lists)
-- Drop the restrictive "Users can view own profile" policy
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;

-- Create a single unified SELECT policy for authenticated users
CREATE POLICY "Authenticated users can view profiles"
ON public.profiles
FOR SELECT
USING (auth.uid() IS NOT NULL);