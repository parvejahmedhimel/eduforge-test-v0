-- Create a simple table for active routine URLs per course
CREATE TABLE public.active_routines (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Active Routine',
  url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(course_id)
);

-- Enable RLS
ALTER TABLE public.active_routines ENABLE ROW LEVEL SECURITY;

-- Policies: Anyone can read, only admins can manage
CREATE POLICY "Anyone can view active routines"
ON public.active_routines FOR SELECT
USING (true);

CREATE POLICY "Admins can insert active routines"
ON public.active_routines FOR INSERT
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update active routines"
ON public.active_routines FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete active routines"
ON public.active_routines FOR DELETE
USING (public.has_role(auth.uid(), 'admin'));

-- Trigger for updated_at
CREATE TRIGGER update_active_routines_updated_at
BEFORE UPDATE ON public.active_routines
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();