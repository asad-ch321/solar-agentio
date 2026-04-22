-- Add phone column to leads (optional)
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS phone text;

-- Add appearance JSON column to chatbots with defaults
ALTER TABLE public.chatbots
  ADD COLUMN IF NOT EXISTS appearance jsonb NOT NULL DEFAULT jsonb_build_object(
    'primary_color', '#1a3a8f',
    'theme', 'light',
    'position', 'bottom-right',
    'header_text', ''
  );