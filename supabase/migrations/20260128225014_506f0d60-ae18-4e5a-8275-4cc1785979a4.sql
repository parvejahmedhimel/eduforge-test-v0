-- Create test_exam_optional_groups table (must be created first due to FK reference)
CREATE TABLE public.test_exam_optional_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  group_name text NOT NULL DEFAULT 'Optional Group',
  allow_replacement boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Create test_exam_config table
CREATE TABLE public.test_exam_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  is_mandatory boolean NOT NULL DEFAULT true,
  marks_allocation integer NOT NULL DEFAULT 25,
  question_count integer NOT NULL DEFAULT 10,
  display_order integer NOT NULL DEFAULT 0,
  optional_group_id uuid REFERENCES test_exam_optional_groups(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Unique constraint: one subject per exam
CREATE UNIQUE INDEX test_exam_config_exam_subject_idx ON test_exam_config(exam_id, subject_id);

-- Create test_exam_subject_questions table
CREATE TABLE public.test_exam_subject_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  marks numeric NOT NULL DEFAULT 1,
  question_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Index for fast lookup
CREATE INDEX test_exam_subject_questions_lookup_idx ON test_exam_subject_questions(exam_id, subject_id);

-- Unique constraint: prevent duplicate questions in same exam/subject
CREATE UNIQUE INDEX test_exam_subject_questions_unique_idx ON test_exam_subject_questions(exam_id, subject_id, question_id);

-- Enable RLS on all tables
ALTER TABLE test_exam_optional_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_exam_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_exam_subject_questions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for test_exam_optional_groups
CREATE POLICY "Admins and moderators can manage test exam optional groups"
ON test_exam_optional_groups FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Anyone can view test exam optional groups"
ON test_exam_optional_groups FOR SELECT
USING (true);

-- RLS Policies for test_exam_config
CREATE POLICY "Admins and moderators can manage test exam config"
ON test_exam_config FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Anyone can view test exam config"
ON test_exam_config FOR SELECT
USING (true);

-- RLS Policies for test_exam_subject_questions
CREATE POLICY "Admins and moderators can manage test exam subject questions"
ON test_exam_subject_questions FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Anyone can view test exam subject questions"
ON test_exam_subject_questions FOR SELECT
USING (true);