// Centralised plan & pricing configuration. Keep this in sync across landing,
// billing dashboard, and the chat edge function.

export type PlanId = "free" | "pro" | "business";

export type PlanConfig = {
  id: PlanId;
  name: string;
  desc: string;
  monthlyPrice: number;        // USD per month, billed monthly
  annualPrice: number;         // USD per month, when billed annually
  annualTotal: number;         // USD billed once per year
  savePct?: number;            // discount % for annual
  chatbots: number;            // max chatbots
  creditsPerChatbot: number;   // credits per chatbot per month
  features: string[];
  highlighted?: boolean;
};

export const PLANS: PlanConfig[] = [
  {
    id: "free",
    name: "Free",
    desc: "Perfect to try things out.",
    monthlyPrice: 0,
    annualPrice: 0,
    annualTotal: 0,
    chatbots: 1,
    creditsPerChatbot: 500,
    features: [
      "1 chatbot",
      "500 credits / month",
      "AI Agent website training",
      "Lead capture",
      "SolarChatbot AI branding (cannot remove)",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    desc: "For growing teams converting real traffic.",
    monthlyPrice: 29,
    annualPrice: 20, // $240/year ÷ 12
    annualTotal: 240,
    savePct: 17,
    chatbots: 3,
    creditsPerChatbot: 3000,
    highlighted: true,
    features: [
      "3 chatbots",
      "3,000 credits per chatbot / month",
      "Everything in Free",
      "Remove SolarChatbot AI branding",
      "Appearance customization",
      "Leads dashboard + XLS export",
      "Analytics",
      "Priority support",
    ],
  },
  {
    id: "business",
    name: "Business",
    desc: "For teams that need scale.",
    monthlyPrice: 49,
    annualPrice: 39, // $470/year ÷ 12 ≈ $39.17
    annualTotal: 470,
    savePct: 20,
    chatbots: 10,
    creditsPerChatbot: 5000,
    features: [
      "10 chatbots",
      "5,000 credits per chatbot / month",
      "Everything in Pro",
      "Early access to new features",
    ],
  },
];

export const CREDIT_ADDON = {
  credits: 10000,
  priceUsd: 5,
  label: "10,000 extra credits",
};

export const getPlan = (id: string | null | undefined): PlanConfig => {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
};

export const creditsPerChatbot = (planId: string | null | undefined): number =>
  getPlan(planId).creditsPerChatbot;

export const maxChatbots = (planId: string | null | undefined): number =>
  getPlan(planId).chatbots;