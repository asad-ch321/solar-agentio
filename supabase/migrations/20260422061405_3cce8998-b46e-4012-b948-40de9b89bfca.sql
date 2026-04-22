-- chatbots: crawl metadata
ALTER TABLE public.chatbots
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS last_crawled_at timestamptz,
  ADD COLUMN IF NOT EXISTS crawl_status text NOT NULL DEFAULT 'idle';

-- leads: follow-up workflow
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS unanswered_question text,
  ADD COLUMN IF NOT EXISTS needs_followup boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'new';

-- Allow public submission of leads for active chatbots (widget is unauthenticated)
DROP POLICY IF EXISTS "Anyone can submit lead for active chatbot" ON public.leads;
CREATE POLICY "Anyone can submit lead for active chatbot"
ON public.leads
FOR INSERT
TO anon, authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = leads.chatbot_id AND c.is_active = true
  )
);

-- Chatbot owners can update lead status (mark contacted/resolved)
DROP POLICY IF EXISTS "Owners update leads of own chatbots" ON public.leads;
CREATE POLICY "Owners update leads of own chatbots"
ON public.leads
FOR UPDATE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.chatbots c WHERE c.id = leads.chatbot_id AND c.user_id = auth.uid())
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.chatbots c WHERE c.id = leads.chatbot_id AND c.user_id = auth.uid())
);