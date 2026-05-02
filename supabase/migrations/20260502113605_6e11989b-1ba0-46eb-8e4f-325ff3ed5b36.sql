-- Knowledge sources table for file-upload bot training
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
CREATE INDEX IF NOT EXISTS idx_knowledge_sources_user_id    ON public.knowledge_sources(user_id);

ALTER TABLE public.knowledge_sources ENABLE ROW LEVEL SECURITY;

-- Owners can view their own
CREATE POLICY "Owners view own knowledge sources"
  ON public.knowledge_sources FOR SELECT
  USING (auth.uid() = user_id);

-- Owners can insert (must be own user_id AND own chatbot)
CREATE POLICY "Owners insert own knowledge sources"
  ON public.knowledge_sources FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.chatbots c
      WHERE c.id = knowledge_sources.chatbot_id AND c.user_id = auth.uid()
    )
  );

-- Owners can update their own (e.g. re-process trigger)
CREATE POLICY "Owners update own knowledge sources"
  ON public.knowledge_sources FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Owners can delete their own
CREATE POLICY "Owners delete own knowledge sources"
  ON public.knowledge_sources FOR DELETE
  USING (auth.uid() = user_id);

-- updated_at trigger
DROP TRIGGER IF EXISTS knowledge_sources_updated_at ON public.knowledge_sources;
CREATE TRIGGER knowledge_sources_updated_at
  BEFORE UPDATE ON public.knowledge_sources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();