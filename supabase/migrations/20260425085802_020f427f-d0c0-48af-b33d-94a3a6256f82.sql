ALTER TABLE public.chatbots
  ADD COLUMN IF NOT EXISTS credits_used integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS credits_reset_at timestamptz NOT NULL DEFAULT date_trunc('month', now());

CREATE INDEX IF NOT EXISTS chatbots_user_id_idx ON public.chatbots(user_id);