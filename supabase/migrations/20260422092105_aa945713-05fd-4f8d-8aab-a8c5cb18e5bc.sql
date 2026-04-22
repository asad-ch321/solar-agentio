ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS job_title text,
ADD COLUMN IF NOT EXISTS country text,
ADD COLUMN IF NOT EXISTS team_size text;