-- ATC System Tables

-- 1. atc_settings - Course ATC Configuration
CREATE TABLE public.atc_settings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    is_enabled boolean NOT NULL DEFAULT false,
    min_weekly_submissions integer NOT NULL DEFAULT 5 CHECK (min_weekly_submissions >= 1 AND min_weekly_submissions <= 7),
    ban_duration_days integer NOT NULL DEFAULT 1 CHECK (ban_duration_days >= 1 AND ban_duration_days <= 7),
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now(),
    UNIQUE(course_id)
);

-- 2. atc_submissions - Daily Progress Records
CREATE TABLE public.atc_submissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    progress_percent integer NOT NULL CHECK (progress_percent >= 0 AND progress_percent <= 100),
    notes text,
    submitted_at date NOT NULL DEFAULT CURRENT_DATE,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    UNIQUE(user_id, course_id, submitted_at)
);

-- 3. atc_bans - ATC Related Bans
CREATE TABLE public.atc_bans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    ban_start timestamp with time zone NOT NULL DEFAULT now(),
    ban_end timestamp with time zone NOT NULL,
    reason text NOT NULL DEFAULT 'ATC নিয়মিত submit করেননি',
    is_active boolean NOT NULL DEFAULT true,
    created_by uuid,
    created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX idx_atc_submissions_user_course ON public.atc_submissions(user_id, course_id);
CREATE INDEX idx_atc_submissions_submitted_at ON public.atc_submissions(submitted_at);
CREATE INDEX idx_atc_bans_user_active ON public.atc_bans(user_id, is_active) WHERE is_active = true;
CREATE INDEX idx_atc_bans_course ON public.atc_bans(course_id);

-- Update timestamp trigger for atc_settings
CREATE TRIGGER update_atc_settings_updated_at
    BEFORE UPDATE ON public.atc_settings
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Enable RLS on all tables
ALTER TABLE public.atc_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atc_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atc_bans ENABLE ROW LEVEL SECURITY;

-- RLS Policies for atc_settings
CREATE POLICY "Admins and moderators can manage ATC settings"
    ON public.atc_settings
    FOR ALL
    USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'moderator'))
    WITH CHECK (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'moderator'));

CREATE POLICY "Anyone can view ATC settings"
    ON public.atc_settings
    FOR SELECT
    USING (true);

-- RLS Policies for atc_submissions
CREATE POLICY "Users can create own submissions"
    ON public.atc_submissions
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own submissions"
    ON public.atc_submissions
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Admins and moderators can view all submissions"
    ON public.atc_submissions
    FOR SELECT
    USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'moderator'));

CREATE POLICY "Anyone can view submissions for leaderboard"
    ON public.atc_submissions
    FOR SELECT
    USING (true);

-- RLS Policies for atc_bans
CREATE POLICY "Admins and moderators can manage ATC bans"
    ON public.atc_bans
    FOR ALL
    USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'moderator'))
    WITH CHECK (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'moderator'));

CREATE POLICY "Users can view own bans"
    ON public.atc_bans
    FOR SELECT
    USING (auth.uid() = user_id);

-- Enable realtime for atc_bans table
ALTER PUBLICATION supabase_realtime ADD TABLE public.atc_bans;