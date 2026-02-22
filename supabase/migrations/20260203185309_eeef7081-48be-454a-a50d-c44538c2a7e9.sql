-- Update the handle_new_user function to include phone and class from user metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    INSERT INTO public.profiles (user_id, unicode_id, roll_number, email, full_name, phone, class)
    VALUES (
        NEW.id,
        generate_unicode_id(),
        generate_roll_number(),
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
        NEW.raw_user_meta_data->>'phone',
        NEW.raw_user_meta_data->>'class'
    );
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'student');
    RETURN NEW;
END;
$function$;