-- Drop unique constraint on subjects.name to allow same subject names across different QB types
ALTER TABLE public.subjects DROP CONSTRAINT IF EXISTS subjects_name_key;

-- Add a unique constraint on (name, question_bank_type_id) instead
ALTER TABLE public.subjects ADD CONSTRAINT subjects_name_qb_type_unique UNIQUE (name, question_bank_type_id);

-- Copy HSC subjects to Admission
INSERT INTO public.subjects (name, question_bank_type_id)
SELECT TRIM(s.name), 'a78191ed-3b1c-4e4c-a9b4-70971fab6a2d'
FROM public.subjects s
WHERE s.question_bank_type_id = '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb'
ON CONFLICT (name, question_bank_type_id) DO NOTHING;

-- Copy HSC papers to Admission
INSERT INTO public.papers (name, subject_id, question_bank_type_id)
SELECT 
  p.name,
  adm_subj.id,
  'a78191ed-3b1c-4e4c-a9b4-70971fab6a2d'
FROM public.papers p
JOIN public.subjects hsc_subj ON p.subject_id = hsc_subj.id AND hsc_subj.question_bank_type_id = '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb'
JOIN public.subjects adm_subj ON LOWER(TRIM(adm_subj.name)) = LOWER(TRIM(hsc_subj.name)) AND adm_subj.question_bank_type_id = 'a78191ed-3b1c-4e4c-a9b4-70971fab6a2d'
WHERE p.question_bank_type_id = '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb';

-- Copy HSC units to Admission
INSERT INTO public.units (name, paper_id, question_bank_type_id)
SELECT 
  u.name,
  adm_paper.id,
  'a78191ed-3b1c-4e4c-a9b4-70971fab6a2d'
FROM public.units u
JOIN public.papers hsc_paper ON u.paper_id = hsc_paper.id AND hsc_paper.question_bank_type_id = '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb'
JOIN public.subjects hsc_subj ON hsc_paper.subject_id = hsc_subj.id
JOIN public.subjects adm_subj ON LOWER(TRIM(adm_subj.name)) = LOWER(TRIM(hsc_subj.name)) AND adm_subj.question_bank_type_id = 'a78191ed-3b1c-4e4c-a9b4-70971fab6a2d'
JOIN public.papers adm_paper ON LOWER(TRIM(adm_paper.name)) = LOWER(TRIM(hsc_paper.name)) AND adm_paper.subject_id = adm_subj.id AND adm_paper.question_bank_type_id = 'a78191ed-3b1c-4e4c-a9b4-70971fab6a2d'
WHERE u.question_bank_type_id = '8aa55803-a17c-4c8c-ba5e-4c1b2901eceb';