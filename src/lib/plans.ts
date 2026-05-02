// Centralised plan & pricing configuration. Keep this in sync across landing,
// billing dashboard, and the chat edge function.

export type PlanId = "free" | "starter" | "growth" | "pro";

export type PlanConfig = {
  id: PlanId;
  name: string;
  desc: string;
  monthlyPrice: number;        // USD per month, billed monthly
  annualPrice: number;         // USD per month, when billed annually
  annualTotal: number;         // USD billed once per year
  savePct?: number;            // discount % for annual
  chatbots: number;            // max chatbots
  messagesPerChatbot: number;  // messages per chatbot per month
  features: string[];
  highlighted?: boolean;
};

export const PLANS: PlanConfig[] = [
  {
    id: "free",
    name: "Free",
    desc: "Try SolarChatbot AI free.",
    monthlyPrice: 0,
    annualPrice: 0,
    annualTotal: 0,
    chatbots: 1,
    messagesPerChatbot: 50,
    features: [
      "1 chatbot",
      "50 messages / month",
      "Full embed allowed",
      "Lead capture included",
      "SolarChatbot AI branding (cannot remove)",
    ],
  },
  {
    id: "starter",
    name: "Starter",
    desc: "For solo solar businesses going live.",
    monthlyPrice: 29,
    annualPrice: 24,
    annualTotal: 290,
    savePct: 17,
    chatbots: 1,
    messagesPerChatbot: 1000,
    features: [
      "1 chatbot",
      "1,000 messages / month",
      "No watermark",
      "Lead capture included",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    desc: "For growing solar teams capturing real leads.",
    monthlyPrice: 59,
    annualPrice: 49,
    annualTotal: 590,
    savePct: 17,
    chatbots: 3,
    messagesPerChatbot: 3000,
    highlighted: true,
    features: [
      "3 chatbots",
      "3,000 messages / month",
      "Lead qualification",
      "CRM export",
      "Priority support",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    desc: "For solar agencies and high-volume installers.",
    monthlyPrice: 99,
    annualPrice: 83,
    annualTotal: 990,
    savePct: 17,
    chatbots: 10,
    messagesPerChatbot: 10000,
    features: [
      "10 chatbots",
      "10,000 messages / month",
      "Appointment booking",
      "Advanced analytics",
      "Priority support",
    ],
  },
];

export const CREDIT_ADDON = {
  credits: 10000, // legacy field name preserved for billing addon code
  priceUsd: 5,
  label: "10,000 extra messages",
};

export const getPlan = (id: string | null | undefined): PlanConfig => {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
};

export const creditsPerChatbot = (planId: string | null | undefined): number =>
  getPlan(planId).messagesPerChatbot;

export const messagesPerChatbot = creditsPerChatbot;

export const maxChatbots = (planId: string | null | undefined): number =>
  getPlan(planId).chatbots;

// Feature gating — used across the dashboard to hide/disable premium features.
const PLAN_RANK: Record<PlanId, number> = {
  free: 0,
  starter: 1,
  growth: 2,
  pro: 3,
};

const planRank = (planId: string | null | undefined): number =>
  PLAN_RANK[(planId as PlanId) ?? "free"] ?? 0;

export const canRemoveBranding = (planId: string | null | undefined): boolean =>
  planRank(planId) >= PLAN_RANK.starter;

export const canExportLeads = (planId: string | null | undefined): boolean =>
  planRank(planId) >= PLAN_RANK.growth;

export const canQualifyLeads = (planId: string | null | undefined): boolean =>
  planRank(planId) >= PLAN_RANK.growth;

export const canBookAppointments = (planId: string | null | undefined): boolean =>
  planRank(planId) >= PLAN_RANK.pro;

export const canViewAdvancedAnalytics = (planId: string | null | undefined): boolean =>
  planRank(planId) >= PLAN_RANK.pro;

// Knowledge file uploads (PDF / DOCX / TXT) — limits per plan.
export type KnowledgeLimits = {
  enabled: boolean;
  maxFiles: number;
  maxFileSizeMb: number;
};

const KNOWLEDGE_LIMITS: Record<PlanId, KnowledgeLimits> = {
  free:    { enabled: false, maxFiles: 0,  maxFileSizeMb: 0 },
  starter: { enabled: true,  maxFiles: 5,  maxFileSizeMb: 2 },
  growth:  { enabled: true,  maxFiles: 20, maxFileSizeMb: 5 },
  pro:     { enabled: true,  maxFiles: 100, maxFileSizeMb: 10 },
};

export const knowledgeLimits = (planId: string | null | undefined): KnowledgeLimits =>
  KNOWLEDGE_LIMITS[(planId as PlanId) ?? "free"] ?? KNOWLEDGE_LIMITS.free;

export const canUploadKnowledge = (planId: string | null | undefined): boolean =>
  knowledgeLimits(planId).enabled;