-- Chatbot config additions
ALTER TABLE public.chatbots
  ADD COLUMN IF NOT EXISTS qualification_questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS booking_enabled boolean NOT NULL DEFAULT false;

-- Lead qualification additions
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS qualification_answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS score integer NOT NULL DEFAULT 0;

-- Appointments table
CREATE TABLE IF NOT EXISTS public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id uuid NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  requested_at timestamptz NOT NULL,
  notes text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_appointments_chatbot_id ON public.appointments(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_appointments_requested_at ON public.appointments(requested_at);

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can book appointment for active chatbot"
  ON public.appointments FOR INSERT
  TO anon, authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = appointments.chatbot_id AND c.is_active = true
  ));

CREATE POLICY "Owners view appointments"
  ON public.appointments FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = appointments.chatbot_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Owners update appointments"
  ON public.appointments FOR UPDATE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = appointments.chatbot_id AND c.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = appointments.chatbot_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Owners delete appointments"
  ON public.appointments FOR DELETE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = appointments.chatbot_id AND c.user_id = auth.uid()
  ));

CREATE TRIGGER appointments_set_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();