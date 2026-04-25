// Shared chatbot configuration types and defaults used across the dashboard,
// the in-app chat tester and the public embed widget.

export type LeadFieldKey =
  | "name"
  | "email"
  | "phone"
  | "location"
  | "company"
  | "job_title"
  | "website"
  | "custom";

export type LeadField = {
  key: LeadFieldKey;
  label: string;
  enabled: boolean;
  required: boolean;
  /** Only meaningful when key === "custom" — the storage slug for extras. */
  custom_id?: string;
};

export const DEFAULT_LEAD_FIELDS: LeadField[] = [
  { key: "name", label: "Full Name", enabled: true, required: true },
  { key: "email", label: "Email Address", enabled: true, required: true },
  { key: "phone", label: "Phone Number", enabled: true, required: false },
  { key: "location", label: "Location / City", enabled: false, required: false },
  { key: "company", label: "Company Name", enabled: false, required: false },
  { key: "job_title", label: "Job Title", enabled: false, required: false },
  { key: "website", label: "Website URL", enabled: false, required: false },
];

export const FIELD_PROMPTS: Record<LeadFieldKey, (firstName: string) => string> = {
  name: () => "Before we start, I'd love to know who I'm talking to.\n\nWhat's your name?",
  email: (n) => `Nice to meet you ${n}!\n\nWhat's your email address?`,
  phone: () => "And your phone number? (optional — type *skip* if you'd rather not)",
  location: () => "Where are you located? (city or country)",
  company: () => "What company are you with?",
  job_title: () => "What's your job title?",
  website: () => "Do you have a website? (paste the URL or type *skip*)",
  custom: () => "One more quick question — could you share that with me?",
};

// ---------------- Appearance ----------------

export type Appearance = {
  // Bubble
  primary_color: string;
  bubble_color: string;
  bubble_position: "bottom-right" | "bottom-left";
  bubble_size: "small" | "medium" | "large";
  bubble_icon_url: string;

  // Window
  header_bg: string;
  header_text_color: string;
  header_text: string;
  header_logo_url: string;
  bot_avatar_url: string;
  chat_bg: string;
  user_bubble_color: string;
  bot_bubble_color: string;

  // Theme + font + branding
  theme: "light" | "dark";
  font_family: "system" | "inter" | "poppins" | "roboto" | "playfair";
  show_branding: boolean;

  // Legacy alias kept for backwards compat with old rows
  position?: "bottom-right" | "bottom-left";
};

export const DEFAULT_APPEARANCE: Appearance = {
  primary_color: "#1a3a8f",
  bubble_color: "#1a3a8f",
  bubble_position: "bottom-right",
  bubble_size: "medium",
  bubble_icon_url: "",

  header_bg: "#1a3a8f",
  header_text_color: "#ffffff",
  header_text: "",
  header_logo_url: "",
  bot_avatar_url: "",
  chat_bg: "#f8fafc",
  user_bubble_color: "#1a3a8f",
  bot_bubble_color: "#ffffff",

  theme: "light",
  font_family: "system",
  show_branding: true,
};

export const FONT_STACKS: Record<Appearance["font_family"], string> = {
  system:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  inter: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  poppins: "'Poppins', -apple-system, BlinkMacSystemFont, sans-serif",
  roboto: "'Roboto', -apple-system, BlinkMacSystemFont, sans-serif",
  playfair: "'Playfair Display', Georgia, serif",
};

export const BUBBLE_PX: Record<Appearance["bubble_size"], number> = {
  small: 48,
  medium: 60,
  large: 72,
};

/** Merge stored appearance JSON with defaults, normalising legacy `position`. */
export function normalizeAppearance(raw: unknown): Appearance {
  const base = { ...DEFAULT_APPEARANCE };
  if (!raw || typeof raw !== "object") return base;
  const a = raw as Partial<Appearance> & { position?: Appearance["bubble_position"] };
  const merged: Appearance = { ...base, ...a };
  if (a.position && !a.bubble_position) merged.bubble_position = a.position;
  if (!a.bubble_color && a.primary_color) merged.bubble_color = a.primary_color;
  if (!a.header_bg && a.primary_color) merged.header_bg = a.primary_color;
  if (!a.user_bubble_color && a.primary_color) merged.user_bubble_color = a.primary_color;
  return merged;
}

export function normalizeLeadFields(raw: unknown): LeadField[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...DEFAULT_LEAD_FIELDS];
  const seen = new Set<string>();
  const out: LeadField[] = [];
  for (const f of raw as LeadField[]) {
    if (!f || typeof f !== "object" || !f.key) continue;
    const id = f.key === "custom" ? `custom:${f.custom_id || f.label}` : f.key;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      key: f.key,
      label: typeof f.label === "string" && f.label ? f.label : f.key,
      enabled: !!f.enabled,
      required: !!f.required,
      custom_id: f.custom_id,
    });
  }
  return out.length ? out : [...DEFAULT_LEAD_FIELDS];
}

export function isPro(plan: string | null | undefined): boolean {
  return plan === "pro" || plan === "business";
}
