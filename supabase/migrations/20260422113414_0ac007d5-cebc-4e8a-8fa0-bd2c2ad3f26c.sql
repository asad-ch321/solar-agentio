-- 1. Add lead_fields config column on chatbots (jsonb array of field definitions)
ALTER TABLE public.chatbots
  ADD COLUMN IF NOT EXISTS lead_fields jsonb NOT NULL DEFAULT
    jsonb_build_array(
      jsonb_build_object('key','name','label','Full Name','enabled',true,'required',true),
      jsonb_build_object('key','email','label','Email Address','enabled',true,'required',true),
      jsonb_build_object('key','phone','label','Phone Number','enabled',true,'required',false)
    );

-- 2. Add extras jsonb column on leads to hold dynamic field values (location, company, job_title, website, custom, etc.)
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS extras jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 3. Storage bucket for chatbot assets (logos, avatars, bubble icons)
INSERT INTO storage.buckets (id, name, public)
VALUES ('chatbot-assets', 'chatbot-assets', true)
ON CONFLICT (id) DO NOTHING;

-- 4. Storage policies: public read, owner-write keyed by user id (first folder = auth.uid())
DROP POLICY IF EXISTS "Chatbot assets are publicly readable" ON storage.objects;
CREATE POLICY "Chatbot assets are publicly readable"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'chatbot-assets');

DROP POLICY IF EXISTS "Users upload chatbot assets to own folder" ON storage.objects;
CREATE POLICY "Users upload chatbot assets to own folder"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'chatbot-assets'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Users update own chatbot assets" ON storage.objects;
CREATE POLICY "Users update own chatbot assets"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'chatbot-assets'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Users delete own chatbot assets" ON storage.objects;
CREATE POLICY "Users delete own chatbot assets"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'chatbot-assets'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );