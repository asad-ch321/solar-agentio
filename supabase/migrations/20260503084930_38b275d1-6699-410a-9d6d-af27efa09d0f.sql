ALTER TABLE public.chatbots ALTER COLUMN appearance SET DEFAULT jsonb_build_object('primary_color', '#f97316', 'theme', 'light', 'position', 'bottom-right', 'header_text', '');

UPDATE public.chatbots
SET appearance = jsonb_set(
  jsonb_set(
    jsonb_set(
      jsonb_set(appearance, '{primary_color}', '"#f97316"'),
      '{bubble_color}', '"#f97316"'
    ),
    '{header_bg}', '"#f97316"'
  ),
  '{user_bubble_color}', '"#f97316"'
)
WHERE appearance->>'primary_color' IN ('#1a3a8f', '#1A3A8F');