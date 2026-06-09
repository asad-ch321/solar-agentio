
-- Revoke EXECUTE on SECURITY DEFINER functions from public roles.
-- These functions are only invoked by triggers or service-role code; no direct API access is needed.
REVOKE EXECUTE ON FUNCTION public.set_updated_at()            FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user()           FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_message_feedback() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_active_subscription(uuid, text) FROM PUBLIC, anon, authenticated;

-- Add explicit INSERT policy to messages so client-side inserts are blocked.
-- Edge functions use service role and bypass RLS.
DROP POLICY IF EXISTS "Block client inserts on messages" ON public.messages;
CREATE POLICY "Block client inserts on messages"
  ON public.messages FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);
