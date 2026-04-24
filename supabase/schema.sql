-- =============================================================================
-- CrawlBot AI — Complete database schema
--
-- Run this file once in the SQL editor of a fresh Supabase project to
-- recreate every table, policy, function, trigger, and storage bucket the
-- app needs. Safe to re-run: every statement uses IF NOT EXISTS / DROP IF
-- EXISTS so it is idempotent.
--
-- After running this file you only need to:
--   1. In Authentication → Providers, enable Email and (optionally) Google.
--   2. Set the GEMINI_API_KEY secret on your edge functions:
--        supabase secrets set GEMINI_API_KEY=...
--   3. Deploy the edge functions:
--        supabase functions deploy chat bot-config crawl-site lead
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helper: updated_at trigger function
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- profiles — one row per auth.users user
-- -----------------------------------------------------------------------------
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

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile"   ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;

CREATE POLICY "Users can view own profile"   ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- chatbots — each user can own many chatbots
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chatbots (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  welcome_message   TEXT NOT NULL DEFAULT 'Hi! How can I help you today?',
  faq_data          TEXT NOT NULL DEFAULT '',
  is_active         BOOLEAN NOT NULL DEFAULT true,
  source_url        TEXT,
  last_crawled_at   TIMESTAMPTZ,
  crawl_status      TEXT NOT NULL DEFAULT 'idle',
  appearance        JSONB NOT NULL DEFAULT jsonb_build_object(
                      'primary_color', '#1a3a8f',
                      'theme', 'light',
                      'position', 'bottom-right',
                      'header_text', ''
                    ),
  lead_fields       JSONB NOT NULL DEFAULT jsonb_build_array(
                      jsonb_build_object('key','name','label','Full Name','enabled',true,'required',true),
                      jsonb_build_object('key','email','label','Email Address','enabled',true,'required',true),
                      jsonb_build_object('key','phone','label','Phone Number','enabled',true,'required',false)
                    ),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chatbots_user_id ON public.chatbots(user_id);

ALTER TABLE public.chatbots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own chatbots"   ON public.chatbots;
DROP POLICY IF EXISTS "Users insert own chatbots" ON public.chatbots;
DROP POLICY IF EXISTS "Users update own chatbots" ON public.chatbots;
DROP POLICY IF EXISTS "Users delete own chatbots" ON public.chatbots;

CREATE POLICY "Users view own chatbots"   ON public.chatbots FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own chatbots" ON public.chatbots FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own chatbots" ON public.chatbots FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own chatbots" ON public.chatbots FOR DELETE USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS chatbots_updated_at ON public.chatbots;
CREATE TRIGGER chatbots_updated_at
  BEFORE UPDATE ON public.chatbots
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- messages — every Q/A logged for analytics
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id  UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  question    TEXT NOT NULL,
  answer      TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_chatbot_id ON public.messages(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON public.messages(created_at DESC);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view messages of own chatbots" ON public.messages;
CREATE POLICY "Users view messages of own chatbots"
  ON public.messages FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = messages.chatbot_id AND c.user_id = auth.uid()
  ));

-- -----------------------------------------------------------------------------
-- leads — captured by the chat widget on the public web
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leads (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id            UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  name                  TEXT NOT NULL,
  email                 TEXT NOT NULL,
  phone                 TEXT,
  unanswered_question   TEXT,
  needs_followup        BOOLEAN NOT NULL DEFAULT false,
  status                TEXT NOT NULL DEFAULT 'new',
  extras                JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_leads_chatbot_id ON public.leads(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON public.leads(created_at DESC);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can submit lead for active chatbot" ON public.leads;
DROP POLICY IF EXISTS "Users view leads of own chatbots"          ON public.leads;
DROP POLICY IF EXISTS "Owners update leads of own chatbots"       ON public.leads;
DROP POLICY IF EXISTS "Users delete leads of own chatbots"        ON public.leads;

-- The embed widget runs unauthenticated, so we let anon users INSERT a lead
-- only when the target chatbot is active.
CREATE POLICY "Anyone can submit lead for active chatbot"
  ON public.leads FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.chatbots c WHERE c.id = leads.chatbot_id AND c.is_active = true)
  );

CREATE POLICY "Users view leads of own chatbots"
  ON public.leads FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c WHERE c.id = leads.chatbot_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Owners update leads of own chatbots"
  ON public.leads FOR UPDATE
  TO authenticated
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

-- -----------------------------------------------------------------------------
-- Auto-create a profile row when a new auth user signs up
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    plan,
    credits_used,
    onboarding_completed,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    'free',
    0,
    false,
    now(),
    now()
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      updated_at = now();
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE LOG 'handle_new_user failed for user %: %', NEW.id, SQLERRM;
    RAISE;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Storage bucket for user-uploaded chatbot assets (logos, avatars, icons)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('chatbot-assets', 'chatbot-assets', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users upload chatbot assets to own folder" ON storage.objects;
DROP POLICY IF EXISTS "Users update own chatbot assets"           ON storage.objects;
DROP POLICY IF EXISTS "Users delete own chatbot assets"           ON storage.objects;

CREATE POLICY "Users upload chatbot assets to own folder"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'chatbot-assets'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users update own chatbot assets"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'chatbot-assets'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users delete own chatbot assets"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'chatbot-assets'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Users can delete own profile" ON public.profiles;
CREATE POLICY "Users can delete own profile"
  ON public.profiles FOR DELETE
  USING (auth.uid() = id);

-- =============================================================================
-- Done. Verify by running:
--   SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';
-- =============================================================================