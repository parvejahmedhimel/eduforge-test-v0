
-- Fix the generate_roll_number function to handle concurrent signups properly
-- Using a sequence-based approach instead of count-based

-- First, create a sequence for roll numbers if not exists
CREATE SEQUENCE IF NOT EXISTS public.roll_number_seq START WITH 1;

-- Drop and recreate the function with better concurrency handling
CREATE OR REPLACE FUNCTION public.generate_roll_number()
RETURNS text
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
    year_part TEXT := to_char(NOW(), 'YYYY');
    seq_val BIGINT;
BEGIN
    -- Get next value from sequence (guaranteed unique)
    seq_val := nextval('public.roll_number_seq');
    RETURN year_part || lpad(seq_val::text, 5, '0');
END;
$function$;

-- Also fix generate_unicode_id to retry on collision
CREATE OR REPLACE FUNCTION public.generate_unicode_id()
RETURNS text
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
    chars TEXT := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    result TEXT;
    i INTEGER;
    max_attempts INTEGER := 10;
    attempt INTEGER := 0;
BEGIN
    LOOP
        result := 'EDU-';
        FOR i IN 1..8 LOOP
            result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
        END LOOP;
        
        -- Check if this ID already exists
        IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE unicode_id = result) THEN
            RETURN result;
        END IF;
        
        attempt := attempt + 1;
        IF attempt >= max_attempts THEN
            -- Fallback: use timestamp-based ID
            RETURN 'EDU-' || to_char(NOW(), 'YYMMDDHH24MISS') || floor(random() * 100)::text;
        END IF;
    END LOOP;
END;
$function$;
