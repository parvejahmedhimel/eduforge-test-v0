-- Add question_bank_type_id to subjects table for QB-type specific subjects
ALTER TABLE public.subjects 
ADD COLUMN question_bank_type_id uuid REFERENCES public.question_bank_types(id) ON DELETE SET NULL;

-- Add question_bank_type_id to papers table for QB-type specific papers  
ALTER TABLE public.papers
ADD COLUMN question_bank_type_id uuid REFERENCES public.question_bank_types(id) ON DELETE SET NULL;

-- Add question_bank_type_id to units table for QB-type specific units
ALTER TABLE public.units
ADD COLUMN question_bank_type_id uuid REFERENCES public.question_bank_types(id) ON DELETE SET NULL;

-- Create indexes for better query performance
CREATE INDEX idx_subjects_question_bank_type_id ON public.subjects(question_bank_type_id);
CREATE INDEX idx_papers_question_bank_type_id ON public.papers(question_bank_type_id);
CREATE INDEX idx_units_question_bank_type_id ON public.units(question_bank_type_id);

-- Comment: After this migration, each Subject/Paper/Unit can optionally belong to a specific QB type
-- If question_bank_type_id is NULL, the subject/paper/unit is considered global/legacy
-- New subjects created through QB-type specific admin pages will have the type_id set