-- Add merit_public column to exams for admin control of leaderboard visibility
ALTER TABLE public.exams ADD COLUMN IF NOT EXISTS merit_public BOOLEAN DEFAULT false;