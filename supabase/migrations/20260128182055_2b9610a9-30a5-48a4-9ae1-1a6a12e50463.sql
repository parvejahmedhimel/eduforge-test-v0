-- Create question_bank_types table
CREATE TABLE public.question_bank_types (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    icon TEXT DEFAULT 'book',
    display_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.question_bank_types ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Anyone can view active question bank types" 
ON public.question_bank_types 
FOR SELECT 
USING (is_active = true);

CREATE POLICY "Admins and moderators can manage question bank types" 
ON public.question_bank_types 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- Add question_bank_type_id to questions table
ALTER TABLE public.questions 
ADD COLUMN question_bank_type_id UUID REFERENCES public.question_bank_types(id) ON DELETE SET NULL;

-- Create junction table for courses and question bank types (many-to-many)
CREATE TABLE public.course_question_bank_access (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    question_bank_type_id UUID NOT NULL REFERENCES public.question_bank_types(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(course_id, question_bank_type_id)
);

-- Enable RLS for junction table
ALTER TABLE public.course_question_bank_access ENABLE ROW LEVEL SECURITY;

-- RLS Policies for junction table
CREATE POLICY "Anyone can view course question bank access" 
ON public.course_question_bank_access 
FOR SELECT 
USING (true);

CREATE POLICY "Admins and moderators can manage course question bank access" 
ON public.course_question_bank_access 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- Create trigger for updated_at
CREATE TRIGGER update_question_bank_types_updated_at
BEFORE UPDATE ON public.question_bank_types
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default question bank types
INSERT INTO public.question_bank_types (name, slug, description, icon, display_order) VALUES
('HSC Level', 'hsc', 'HSC বোর্ড পরীক্ষার প্রশ্ন', 'graduation-cap', 1),
('Admission', 'admission', 'বিশ্ববিদ্যালয় ভর্তি পরীক্ষার প্রশ্ন', 'building-2', 2);