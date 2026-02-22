-- Create course_types table
CREATE TABLE public.course_types (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.course_types ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Anyone can view active course types"
ON public.course_types
FOR SELECT
USING (is_active = true);

CREATE POLICY "Admins can manage course types"
ON public.course_types
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Add course_type_id to courses table
ALTER TABLE public.courses 
ADD COLUMN course_type_id UUID REFERENCES public.course_types(id) ON DELETE SET NULL;

-- Create index for better performance
CREATE INDEX idx_courses_course_type_id ON public.courses(course_type_id);

-- Add trigger for updated_at
CREATE TRIGGER update_course_types_updated_at
BEFORE UPDATE ON public.course_types
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default course types
INSERT INTO public.course_types (name, slug, description, display_order) VALUES
('একাডেমিক', 'academic', 'HSC এবং স্কুল পর্যায়ের কোর্স', 1),
('এডমিশন', 'admission', 'বিশ্ববিদ্যালয় ভর্তি পরীক্ষার কোর্স', 2);