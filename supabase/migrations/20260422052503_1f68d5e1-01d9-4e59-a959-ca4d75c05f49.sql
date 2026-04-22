CREATE TABLE public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id uuid NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_leads_chatbot_id ON public.leads(chatbot_id);
CREATE INDEX idx_leads_created_at ON public.leads(created_at DESC);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view leads of own chatbots"
  ON public.leads FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = leads.chatbot_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Users delete leads of own chatbots"
  ON public.leads FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = leads.chatbot_id AND c.user_id = auth.uid()
  ));