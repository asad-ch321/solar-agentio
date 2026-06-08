-- =====================================================
-- Storage bucket: chatbot-assets (public)
-- =====================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('chatbot-assets', 'chatbot-assets', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users upload chatbot assets to own folder" ON storage.objects;
DROP POLICY IF EXISTS "Users update own chatbot assets"           ON storage.objects;
DROP POLICY IF EXISTS "Users delete own chatbot assets"           ON storage.objects;
DROP POLICY IF EXISTS "Public read chatbot assets"                ON storage.objects;

CREATE POLICY "Public read chatbot assets"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'chatbot-assets');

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

-- =====================================================
-- Auto-create profile row on auth signup
-- =====================================================
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
