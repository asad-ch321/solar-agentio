-- =============================================================================
-- CrawlBot AI — Clean Database Schema (01-schema-public.sql)
--
-- Run this file directly in the Supabase SQL Editor.
-- No backslash commands, no escape characters.
-- Every statement is idempotent (IF NOT EXISTS / DROP IF EXISTS).
-- =============================================================================

-- ------------------------------------------------------------------------------
-- Helper functions
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (
    id, email, plan, credits_used, onboarding_completed, created_at, updated_at
  )
  VALUES (
    NEW.id, COALESCE(NEW.email, ''), 'free', 0, false, now(), now()
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email, updated_at = now();
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE LOG 'handle_new_user failed for user %: %', NEW.id, SQLERRM;
    RAISE;
END;
$$;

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

CREATE OR REPLACE FUNCTION public.has_active_subscription(user_uuid uuid, check_env text DEFAULT 'live')
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.subscriptions
    WHERE user_id = user_uuid
      AND environment = check_env
      AND (
        (status IN ('active', 'trialing') AND (current_period_end IS NULL OR current_period_end > now()))
        OR (status = 'canceled' AND current_period_end > now())
      )
  );
$$;

-- ------------------------------------------------------------------------------
-- Table: profiles
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id                    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email                 TEXT NOT NULL,
  plan                  TEXT NOT NULL DEFAULT 'free',
  credits_used          INTEGER NOT NULL DEFAULT 0,
  trial_start_date      TIMESTAMPTZ,
  full_name             TEXT,
  phone                 TEXT,
  location              TEXT,
  business_name         TEXT,
  business_type         TEXT,
  website_url           TEXT,
  heard_from            TEXT,
  job_title             TEXT,
  country               TEXT,
  team_size             TEXT,
  onboarded_at          TIMESTAMPTZ,
  onboarding_completed  BOOLEAN NOT NULL DEFAULT false,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile"     ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile"    ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile"    ON public.profiles;
DROP POLICY IF EXISTS "Users can delete own profile"    ON public.profiles;

CREATE POLICY "Users can view own profile"   ON public.profiles FOR SELECT    USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile"   ON public.profiles FOR INSERT    WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile"   ON public.profiles FOR UPDATE    USING (auth.uid() = id);
CREATE POLICY "Users can delete own profile"   ON public.profiles FOR DELETE    USING (auth.uid() = id);

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- Table: chatbots
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chatbots (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name                    TEXT NOT NULL,
  welcome_message         TEXT NOT NULL DEFAULT 'Hi! How can I help you today?',
  faq_data                TEXT NOT NULL DEFAULT '',
  is_active               BOOLEAN NOT NULL DEFAULT true,
  source_url              TEXT,
  last_crawled_at         TIMESTAMPTZ,
  crawl_status            TEXT NOT NULL DEFAULT 'idle',
  appearance              JSONB NOT NULL DEFAULT jsonb_build_object(
                            'primary_color', '#f97316',
                            'theme', 'light',
                            'position', 'bottom-right',
                            'header_text', ''
                          ),
  lead_fields             JSONB NOT NULL DEFAULT jsonb_build_array(
                            jsonb_build_object('key','name','label','Full Name','enabled',true,'required',true),
                            jsonb_build_object('key','email','label','Email Address','enabled',true,'required',true),
                            jsonb_build_object('key','phone','label','Phone Number','enabled',true,'required',false)
                          ),
  credits_used            INTEGER NOT NULL DEFAULT 0,
  credits_reset_at        TIMESTAMPTZ NOT NULL DEFAULT date_trunc('month', now()),
  allowed_domains         TEXT[] NOT NULL DEFAULT '{}',
  qualification_questions JSONB NOT NULL DEFAULT '[]',
  booking_enabled         BOOLEAN NOT NULL DEFAULT false,
  qa_pairs                JSONB NOT NULL DEFAULT '[]',
  system_prompt           TEXT NOT NULL DEFAULT '',
  persona                 TEXT NOT NULL DEFAULT 'residential_solar',
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chatbots_user_id_idx ON public.chatbots(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.chatbots TO authenticated;
GRANT ALL ON public.chatbots TO service_role;

ALTER TABLE public.chatbots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own chatbots"   ON public.chatbots;
DROP POLICY IF EXISTS "Users insert own chatbots" ON public.chatbots;
DROP POLICY IF EXISTS "Users update own chatbots" ON public.chatbots;
DROP POLICY IF EXISTS "Users delete own chatbots" ON public.chatbots;

CREATE POLICY "Users view own chatbots"   ON public.chatbots FOR SELECT    USING (auth.uid() = user_id);
CREATE POLICY "Users insert own chatbots" ON public.chatbots FOR INSERT    WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own chatbots" ON public.chatbots FOR UPDATE    USING (auth.uid() = user_id);
CREATE POLICY "Users delete own chatbots" ON public.chatbots FOR DELETE    USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS chatbots_updated_at ON public.chatbots;
CREATE TRIGGER chatbots_updated_at BEFORE UPDATE ON public.chatbots
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- Table: messages
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id  UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  question    TEXT NOT NULL,
  answer      TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  visitor_id  TEXT,
  visitor_name TEXT,
  visitor_email TEXT,
  feedback    TEXT,
  owner_note  TEXT
);

CREATE INDEX IF NOT EXISTS idx_messages_chatbot_id ON public.messages(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_messages_visitor_id ON public.messages(chatbot_id, visitor_id, created_at DESC);

GRANT SELECT, UPDATE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view messages of own chatbots" ON public.messages;
DROP POLICY IF EXISTS "Owners update messages of own chatbots" ON public.messages;
DROP POLICY IF EXISTS "Block all direct inserts on messages" ON public.messages;

CREATE POLICY "Users view messages of own chatbots"
  ON public.messages FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = messages.chatbot_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Owners update messages of own chatbots"
  ON public.messages FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = messages.chatbot_id AND c.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = messages.chatbot_id AND c.user_id = auth.uid()
  ));

-- Inserts go through edge functions with service_role; block direct client inserts
CREATE POLICY "Block all direct inserts on messages"
  ON public.messages FOR INSERT WITH CHECK (false);

DROP TRIGGER IF EXISTS messages_validate_feedback ON public.messages;
CREATE TRIGGER messages_validate_feedback
  BEFORE INSERT OR UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.validate_message_feedback();

-- ------------------------------------------------------------------------------
-- Table: leads
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leads (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id            UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  name                  TEXT NOT NULL,
  email                 TEXT NOT NULL,
  phone                 TEXT,
  unanswered_question   TEXT,
  needs_followup        BOOLEAN NOT NULL DEFAULT false,
  status                TEXT NOT NULL DEFAULT 'new',
  extras                JSONB NOT NULL DEFAULT '{}',
  qualification_answers JSONB NOT NULL DEFAULT '{}',
  score                 INTEGER NOT NULL DEFAULT 0,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_leads_chatbot_id ON public.leads(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON public.leads(created_at DESC);

GRANT SELECT, UPDATE, DELETE ON public.leads TO authenticated;
GRANT INSERT ON public.leads TO anon, authenticated;
GRANT ALL ON public.leads TO service_role;

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can submit lead for active chatbot" ON public.leads;
DROP POLICY IF EXISTS "Users view leads of own chatbots"          ON public.leads;
DROP POLICY IF EXISTS "Owners update leads of own chatbots"       ON public.leads;
DROP POLICY IF EXISTS "Users delete leads of own chatbots"        ON public.leads;

CREATE POLICY "Anyone can submit lead for active chatbot"
  ON public.leads FOR INSERT TO anon, authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = leads.chatbot_id AND c.is_active = true
  ));

CREATE POLICY "Users view leads of own chatbots"
  ON public.leads FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = leads.chatbot_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Owners update leads of own chatbots"
  ON public.leads FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = leads.chatbot_id AND c.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = leads.chatbot_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Users delete leads of own chatbots"
  ON public.leads FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = leads.chatbot_id AND c.user_id = auth.uid()
  ));

-- ------------------------------------------------------------------------------
-- Table: appointments
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.appointments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id    UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  phone         TEXT,
  requested_at  TIMESTAMPTZ NOT NULL,
  notes         TEXT,
  status        TEXT NOT NULL DEFAULT 'pending',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_appointments_chatbot_id ON public.appointments(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_appointments_requested_at ON public.appointments(requested_at);

GRANT SELECT, UPDATE, DELETE ON public.appointments TO authenticated;
GRANT INSERT ON public.appointments TO anon, authenticated;
GRANT ALL ON public.appointments TO service_role;

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can book appointment for active chatbot" ON public.appointments;
DROP POLICY IF EXISTS "Owners view appointments"                       ON public.appointments;
DROP POLICY IF EXISTS "Owners update appointments"                     ON public.appointments;
DROP POLICY IF EXISTS "Owners delete appointments"                     ON public.appointments;

CREATE POLICY "Anyone can book appointment for active chatbot"
  ON public.appointments FOR INSERT TO anon, authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = appointments.chatbot_id AND c.is_active = true
  ));

CREATE POLICY "Owners view appointments"
  ON public.appointments FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = appointments.chatbot_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Owners update appointments"
  ON public.appointments FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = appointments.chatbot_id AND c.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = appointments.chatbot_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Owners delete appointments"
  ON public.appointments FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = appointments.chatbot_id AND c.user_id = auth.uid()
  ));

DROP TRIGGER IF EXISTS appointments_set_updated_at ON public.appointments;
CREATE TRIGGER appointments_set_updated_at BEFORE UPDATE ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- Table: knowledge_sources
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.knowledge_sources (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id      UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL,
  file_name       TEXT NOT NULL,
  file_size       INTEGER NOT NULL DEFAULT 0,
  mime_type       TEXT NOT NULL DEFAULT 'application/octet-stream',
  storage_path    TEXT NOT NULL,
  extracted_text  TEXT NOT NULL DEFAULT '',
  status          TEXT NOT NULL DEFAULT 'pending',
  error_message   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_sources_chatbot_id ON public.knowledge_sources(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_sources_user_id ON public.knowledge_sources(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.knowledge_sources TO authenticated;
GRANT ALL ON public.knowledge_sources TO service_role;

ALTER TABLE public.knowledge_sources ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners view own knowledge sources"   ON public.knowledge_sources;
DROP POLICY IF EXISTS "Owners insert own knowledge sources"  ON public.knowledge_sources;
DROP POLICY IF EXISTS "Owners update own knowledge sources"  ON public.knowledge_sources;
DROP POLICY IF EXISTS "Owners delete own knowledge sources"  ON public.knowledge_sources;

CREATE POLICY "Owners view own knowledge sources"
  ON public.knowledge_sources FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Owners insert own knowledge sources"
  ON public.knowledge_sources FOR INSERT
  WITH CHECK (auth.uid() = user_id AND EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = knowledge_sources.chatbot_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Owners update own knowledge sources"
  ON public.knowledge_sources FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owners delete own knowledge sources"
  ON public.knowledge_sources FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS knowledge_sources_updated_at ON public.knowledge_sources;
CREATE TRIGGER knowledge_sources_updated_at BEFORE UPDATE ON public.knowledge_sources
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- Table: rate_limits
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rate_limits (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id    UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  ip_hash       TEXT NOT NULL,
  bucket_start  TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 1,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rate_limits_bucket_start_idx ON public.rate_limits(bucket_start);
CREATE UNIQUE INDEX IF NOT EXISTS rate_limits_unique_bucket ON public.rate_limits(chatbot_id, ip_hash, bucket_start);

GRANT SELECT ON public.rate_limits TO authenticated;
GRANT ALL ON public.rate_limits TO service_role;

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners view own rate limits" ON public.rate_limits;
CREATE POLICY "Owners view own rate limits"
  ON public.rate_limits FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = rate_limits.chatbot_id AND c.user_id = auth.uid()
  ));

-- ------------------------------------------------------------------------------
-- Table: subscriptions
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  paddle_subscription_id  TEXT NOT NULL,
  paddle_customer_id      TEXT NOT NULL,
  product_id              TEXT NOT NULL,
  price_id                TEXT NOT NULL,
  status                  TEXT NOT NULL DEFAULT 'active',
  current_period_start    TIMESTAMPTZ,
  current_period_end      TIMESTAMPTZ,
  cancel_at_period_end    BOOLEAN NOT NULL DEFAULT false,
  environment             TEXT NOT NULL DEFAULT 'sandbox',
  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_paddle_subscription_id_key ON public.subscriptions(paddle_subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON public.subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_paddle_id ON public.subscriptions(paddle_subscription_id);

GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own subscription" ON public.subscriptions;
DROP POLICY IF EXISTS "Service role can manage subscriptions" ON public.subscriptions;

CREATE POLICY "Users can view own subscription"
  ON public.subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage subscriptions"
  ON public.subscriptions
  USING (auth.role() = 'service_role');

DROP TRIGGER IF EXISTS set_subscriptions_updated_at ON public.subscriptions;
CREATE TRIGGER set_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- Table: transactions
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  paddle_transaction_id TEXT NOT NULL,
  paddle_customer_id    TEXT,
  paddle_subscription_id  TEXT,
  description           TEXT,
  amount_cents          INTEGER NOT NULL DEFAULT 0,
  currency              TEXT NOT NULL DEFAULT 'USD',
  status                TEXT NOT NULL DEFAULT 'completed',
  environment           TEXT NOT NULL DEFAULT 'sandbox',
  invoice_url           TEXT,
  occurred_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS transactions_paddle_transaction_id_key ON public.transactions(paddle_transaction_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user ON public.transactions(user_id, environment, occurred_at DESC);

GRANT SELECT ON public.transactions TO authenticated;
GRANT ALL ON public.transactions TO service_role;

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Service role manages transactions" ON public.transactions;

CREATE POLICY "Users view own transactions"
  ON public.transactions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role manages transactions"
  ON public.transactions
  USING (auth.role() = 'service_role');

-- ------------------------------------------------------------------------------
-- Auth trigger: auto-create profile on signup
-- ------------------------------------------------------------------------------
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- Done. Verify tables:
--   SELECT table_name
--   FROM information_schema.tables
--   WHERE table_schema = 'public';
-- =============================================================================
