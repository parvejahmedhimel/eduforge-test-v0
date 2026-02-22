-- Create role_permissions table to define what each role can access
CREATE TABLE public.role_permissions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  role text NOT NULL,
  permission_key text NOT NULL,
  permission_name text NOT NULL,
  is_enabled boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(role, permission_key)
);

-- Enable RLS
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

-- Anyone can view permissions (needed for frontend to check access)
CREATE POLICY "Anyone can view role permissions"
ON public.role_permissions
FOR SELECT
USING (true);

-- Only admins can manage permissions
CREATE POLICY "Admins can manage role permissions"
ON public.role_permissions
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create trigger for updated_at
CREATE TRIGGER update_role_permissions_updated_at
BEFORE UPDATE ON public.role_permissions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default permissions for moderator role
INSERT INTO public.role_permissions (role, permission_key, permission_name, is_enabled) VALUES
-- Moderator permissions
('moderator', 'view_questions', 'প্রশ্ন ব্যাংক দেখা', true),
('moderator', 'manage_questions', 'প্রশ্ন যোগ/সম্পাদনা', true),
('moderator', 'view_subjects', 'সাবজেক্ট দেখা', true),
('moderator', 'manage_subjects', 'সাবজেক্ট যোগ/সম্পাদনা', true),
('moderator', 'ai_questions', 'AI প্রশ্ন জেনারেটর', true),
('moderator', 'bulk_import', 'বাল্ক ইম্পোর্ট', true),
('moderator', 'view_courses', 'কোর্স দেখা', false),
('moderator', 'manage_courses', 'কোর্স যোগ/সম্পাদনা', false),
('moderator', 'view_exams', 'পরীক্ষা দেখা', false),
('moderator', 'manage_exams', 'পরীক্ষা যোগ/সম্পাদনা', false),
('moderator', 'view_users', 'ইউজার দেখা', false),
('moderator', 'manage_users', 'ইউজার ম্যানেজমেন্ট', false),
('moderator', 'view_payments', 'পেমেন্ট দেখা', false),
('moderator', 'manage_payments', 'পেমেন্ট ভেরিফিকেশন', false),
('moderator', 'view_coupons', 'কুপন দেখা', false),
('moderator', 'manage_coupons', 'কুপন যোগ/সম্পাদনা', false),
('moderator', 'view_mentors', 'মেন্টর দেখা', false),
('moderator', 'manage_mentors', 'মেন্টর যোগ/সম্পাদনা', false),
('moderator', 'view_notifications', 'নোটিফিকেশন দেখা', false),
('moderator', 'send_notifications', 'নোটিফিকেশন পাঠানো', false),
('moderator', 'view_settings', 'সেটিংস দেখা', false),
('moderator', 'manage_settings', 'সেটিংস পরিবর্তন', false),
('moderator', 'view_routines', 'রুটিন দেখা', false),
('moderator', 'manage_routines', 'রুটিন যোগ/সম্পাদনা', false),
('moderator', 'view_course_types', 'কোর্স টাইপ দেখা', false),
('moderator', 'manage_course_types', 'কোর্স টাইপ যোগ/সম্পাদনা', false);

-- Add delete policy for user_roles (fix the role removal issue)
DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;

CREATE POLICY "Admins can view all roles"
ON public.user_roles
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert roles"
ON public.user_roles
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update roles"
ON public.user_roles
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete roles"
ON public.user_roles
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));