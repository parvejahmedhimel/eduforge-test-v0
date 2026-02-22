-- Fix security warnings: Add search_path to functions

-- Fix generate_unicode_id function
CREATE OR REPLACE FUNCTION public.generate_unicode_id()
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    chars TEXT := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    result TEXT := 'EDU-';
    i INTEGER;
BEGIN
    FOR i IN 1..8 LOOP
        result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
    END LOOP;
    RETURN result;
END;
$$;

-- Fix generate_roll_number function
CREATE OR REPLACE FUNCTION public.generate_roll_number()
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    year_part TEXT := to_char(NOW(), 'YYYY');
    seq_part TEXT;
    count_today INTEGER;
BEGIN
    SELECT COUNT(*) + 1 INTO count_today FROM public.profiles 
    WHERE created_at::date = CURRENT_DATE;
    seq_part := lpad(count_today::text, 5, '0');
    RETURN year_part || seq_part;
END;
$$;