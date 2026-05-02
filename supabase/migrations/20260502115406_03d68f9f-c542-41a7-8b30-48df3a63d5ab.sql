CREATE OR REPLACE FUNCTION public.validate_message_feedback()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.feedback IS NOT NULL AND NEW.feedback NOT IN ('up', 'down') THEN
    RAISE EXCEPTION 'feedback must be up, down, or null';
  END IF;
  RETURN NEW;
END;
$$;