-- Messages: track visitor + feedback + owner note
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS visitor_id     TEXT,
  ADD COLUMN IF NOT EXISTS visitor_name   TEXT,
  ADD COLUMN IF NOT EXISTS visitor_email  TEXT,
  ADD COLUMN IF NOT EXISTS feedback       TEXT,
  ADD COLUMN IF NOT EXISTS owner_note     TEXT;

CREATE INDEX IF NOT EXISTS idx_messages_visitor_id ON public.messages(chatbot_id, visitor_id, created_at DESC);

-- Validation trigger: feedback can only be 'up', 'down', or null
CREATE OR REPLACE FUNCTION public.validate_message_feedback()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.feedback IS NOT NULL AND NEW.feedback NOT IN ('up', 'down') THEN
    RAISE EXCEPTION 'feedback must be up, down, or null';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS messages_validate_feedback ON public.messages;
CREATE TRIGGER messages_validate_feedback
  BEFORE INSERT OR UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.validate_message_feedback();

-- Chatbots: custom system prompt + persona template
ALTER TABLE public.chatbots
  ADD COLUMN IF NOT EXISTS system_prompt TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS persona       TEXT NOT NULL DEFAULT 'residential_solar';

-- Allow owners to update messages (for owner_note); chat widget feedback handled via edge function
DROP POLICY IF EXISTS "Owners update messages of own chatbots" ON public.messages;
CREATE POLICY "Owners update messages of own chatbots"
  ON public.messages FOR UPDATE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = messages.chatbot_id AND c.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = messages.chatbot_id AND c.user_id = auth.uid()
  ));