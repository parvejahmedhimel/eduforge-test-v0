-- Add discount timer and routine fields to courses table
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS discount_end_time timestamp with time zone;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS routine_pdf_url text;

-- Create running_routines table for user-specific running routines
CREATE TABLE IF NOT EXISTS public.running_routines (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  routine_data jsonb DEFAULT '[]'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id, course_id)
);

-- Enable RLS
ALTER TABLE public.running_routines ENABLE ROW LEVEL SECURITY;

-- RLS Policies for running_routines
CREATE POLICY "Users can view own running routines" ON public.running_routines
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all running routines" ON public.running_routines
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert running routines for users" ON public.running_routines
  FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Add trigger for updated_at
CREATE TRIGGER update_running_routines_updated_at
BEFORE UPDATE ON public.running_routines
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();