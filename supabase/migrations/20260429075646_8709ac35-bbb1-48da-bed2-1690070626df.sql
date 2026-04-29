-- 1. Domain whitelist on chatbots
ALTER TABLE public.chatbots
  ADD COLUMN IF NOT EXISTS allowed_domains text[] NOT NULL DEFAULT '{}';

-- 2. Rate limit tracking table (per chatbot + IP + minute bucket)
CREATE TABLE IF NOT EXISTS public.rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id uuid NOT NULL,
  ip_hash text NOT NULL,
  bucket_start timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS rate_limits_unique_bucket
  ON public.rate_limits (chatbot_id, ip_hash, bucket_start);

CREATE INDEX IF NOT EXISTS rate_limits_bucket_start_idx
  ON public.rate_limits (bucket_start);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Only owners can read their own chatbot's rate limit rows; writes happen via service role only.
CREATE POLICY "Owners view own rate limits"
ON public.rate_limits
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = rate_limits.chatbot_id
      AND c.user_id = auth.uid()
  )
);