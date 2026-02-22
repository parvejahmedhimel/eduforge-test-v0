-- Create QB relations table for linking related question banks
CREATE TABLE public.question_bank_relations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  source_type_id UUID NOT NULL REFERENCES public.question_bank_types(id) ON DELETE CASCADE,
  related_type_id UUID NOT NULL REFERENCES public.question_bank_types(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(source_type_id, related_type_id),
  CHECK (source_type_id != related_type_id)
);

-- Enable RLS
ALTER TABLE public.question_bank_relations ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Admins and moderators can manage QB relations"
ON public.question_bank_relations
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Anyone can view QB relations"
ON public.question_bank_relations
FOR SELECT
USING (true);

-- Update existing subjects to HSC type
UPDATE public.subjects 
SET question_bank_type_id = '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb'
WHERE question_bank_type_id IS NULL;

-- Update existing papers to HSC type
UPDATE public.papers 
SET question_bank_type_id = '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb'
WHERE question_bank_type_id IS NULL;

-- Update existing units to HSC type
UPDATE public.units 
SET question_bank_type_id = '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb'
WHERE question_bank_type_id IS NULL;

-- Update existing questions to HSC type
UPDATE public.questions 
SET question_bank_type_id = '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb'
WHERE question_bank_type_id IS NULL;

-- Also link all existing questions to HSC in the many-to-many table
INSERT INTO public.question_question_bank_types (question_id, question_bank_type_id)
SELECT q.id, '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb'
FROM public.questions q
WHERE NOT EXISTS (
  SELECT 1 FROM public.question_question_bank_types qqbt 
  WHERE qqbt.question_id = q.id AND qqbt.question_bank_type_id = '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb'
);

-- Also link all existing questions to Admission type
INSERT INTO public.question_question_bank_types (question_id, question_bank_type_id)
SELECT q.id, 'a78191ed-3b1c-4e4c-a9b4-70971fab6a2d'
FROM public.questions q
WHERE NOT EXISTS (
  SELECT 1 FROM public.question_question_bank_types qqbt 
  WHERE qqbt.question_id = q.id AND qqbt.question_bank_type_id = 'a78191ed-3b1c-4e4c-a9b4-70971fab6a2d'
);