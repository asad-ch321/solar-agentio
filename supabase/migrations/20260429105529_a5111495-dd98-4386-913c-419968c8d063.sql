
DROP POLICY IF EXISTS "Owners view own rate limits" ON public.rate_limits;
CREATE POLICY "Owners view own rate limits" ON public.rate_limits
  FOR SELECT TO public
  USING (EXISTS (SELECT 1 FROM public.chatbots c WHERE c.id = rate_limits.chatbot_id AND c.user_id = auth.uid()));
