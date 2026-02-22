-- Create junction table for many-to-many relationship between questions and question bank types
CREATE TABLE public.question_question_bank_types (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  question_bank_type_id UUID NOT NULL REFERENCES public.question_bank_types(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(question_id, question_bank_type_id)
);

-- Enable RLS
ALTER TABLE public.question_question_bank_types ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Admins and moderators can manage question type links"
ON public.question_question_bank_types
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Anyone can view question type links"
ON public.question_question_bank_types
FOR SELECT
USING (true);

-- Create index for faster lookups
CREATE INDEX idx_question_qb_types_question ON public.question_question_bank_types(question_id);
CREATE INDEX idx_question_qb_types_type ON public.question_question_bank_types(question_bank_type_id);

-- Migrate existing questions with question_bank_type_id to the new junction table
INSERT INTO public.question_question_bank_types (question_id, question_bank_type_id)
SELECT id, question_bank_type_id
FROM public.questions
WHERE question_bank_type_id IS NOT NULL;

-- Migrate all questions without a type to HSC Level (first existing type)
INSERT INTO public.question_question_bank_types (question_id, question_bank_type_id)
SELECT q.id, '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb'
FROM public.questions q
WHERE q.question_bank_type_id IS NULL
AND NOT EXISTS (
  SELECT 1 FROM public.question_question_bank_types qqbt 
  WHERE qqbt.question_id = q.id
);