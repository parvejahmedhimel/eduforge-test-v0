-- Fix remaining tables that don't have moderator access yet
-- Using DROP POLICY IF EXISTS to make this idempotent

-- EXAMS table
DROP POLICY IF EXISTS "Admins can manage exams" ON public.exams;
DROP POLICY IF EXISTS "Admins and moderators can manage exams" ON public.exams;
CREATE POLICY "Admins and moderators can manage exams" 
ON public.exams FOR ALL TO authenticated 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- EXAM_QUESTIONS table
DROP POLICY IF EXISTS "Admins can manage exam questions" ON public.exam_questions;
DROP POLICY IF EXISTS "Admins and moderators can manage exam questions" ON public.exam_questions;
CREATE POLICY "Admins and moderators can manage exam questions" 
ON public.exam_questions FOR ALL TO authenticated 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- COURSES table
DROP POLICY IF EXISTS "Admins can manage courses" ON public.courses;
DROP POLICY IF EXISTS "Admins and moderators can manage courses" ON public.courses;
CREATE POLICY "Admins and moderators can manage courses" 
ON public.courses FOR ALL TO authenticated 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- COUPONS table
DROP POLICY IF EXISTS "Admins can manage coupons" ON public.coupons;
DROP POLICY IF EXISTS "Admins and moderators can manage coupons" ON public.coupons;
CREATE POLICY "Admins and moderators can manage coupons" 
ON public.coupons FOR ALL TO authenticated 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- COURSE_TYPES table
DROP POLICY IF EXISTS "Admins can manage course types" ON public.course_types;
DROP POLICY IF EXISTS "Admins and moderators can manage course types" ON public.course_types;
CREATE POLICY "Admins and moderators can manage course types" 
ON public.course_types FOR ALL TO authenticated 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- MENTORS table
DROP POLICY IF EXISTS "Admins can manage mentors" ON public.mentors;
DROP POLICY IF EXISTS "Admins and moderators can manage mentors" ON public.mentors;
CREATE POLICY "Admins and moderators can manage mentors" 
ON public.mentors FOR ALL TO authenticated 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- COURSE_MENTORS table
DROP POLICY IF EXISTS "Admins can manage course mentors" ON public.course_mentors;
DROP POLICY IF EXISTS "Admins and moderators can manage course mentors" ON public.course_mentors;
CREATE POLICY "Admins and moderators can manage course mentors" 
ON public.course_mentors FOR ALL TO authenticated 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- ACTIVE_ROUTINES table - replace separate policies with one ALL policy
DROP POLICY IF EXISTS "Admins can delete active routines" ON public.active_routines;
DROP POLICY IF EXISTS "Admins can insert active routines" ON public.active_routines;
DROP POLICY IF EXISTS "Admins can update active routines" ON public.active_routines;
DROP POLICY IF EXISTS "Admins and moderators can manage active routines" ON public.active_routines;
CREATE POLICY "Admins and moderators can manage active routines" 
ON public.active_routines FOR ALL TO authenticated 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- NOTIFICATIONS table
DROP POLICY IF EXISTS "Admins can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Admins can view all notifications" ON public.notifications;
DROP POLICY IF EXISTS "Admins and moderators can manage notifications" ON public.notifications;
CREATE POLICY "Admins and moderators can manage notifications" 
ON public.notifications FOR ALL TO authenticated 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));