-- Add exam_format column to exams table (quiz = one question at a time, exam = all questions on one page)
ALTER TABLE public.exams 
ADD COLUMN IF NOT EXISTS exam_format text NOT NULL DEFAULT 'quiz' CHECK (exam_format IN ('quiz', 'exam'));