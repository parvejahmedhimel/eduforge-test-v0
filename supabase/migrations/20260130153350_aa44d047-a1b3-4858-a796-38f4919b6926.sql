-- Fix the overly permissive certificate insert policy
DROP POLICY IF EXISTS "System can create certificates" ON storage.objects;

-- Create proper certificate upload policy for authenticated users
CREATE POLICY "Authenticated users can upload certificates"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'certificates' 
  AND auth.uid() IS NOT NULL
);