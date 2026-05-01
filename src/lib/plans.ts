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
    creditsPerChatbot: 100,
    features: [
      "1 chatbot",
      "100 credits / month",
      "Basic lead capture",
      "SolarChatbot AI branding (cannot remove)",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    desc: "For growing teams converting real traffic.",
    monthlyPrice: 49,
    annualPrice: 41, // $490/year ÷ 12 ≈ $40.83
    annualTotal: 490,
    savePct: 17,
    chatbots: 3,
    creditsPerChatbot: 1000,
    highlighted: true,
    features: [
      "3 chatbots",
      "1,000 credits / month",
      "Everything in Free",
      "Remove SolarChatbot AI branding",
      "Appearance customization",
      "Leads dashboard + XLS export",
      "Priority support",
    ],
  },
  {
    id: "business",
    name: "Business",
    desc: "For teams that need scale.",
    monthlyPrice: 99,
    annualPrice: 83, // $990/year ÷ 12 ≈ $82.50
    annualTotal: 990,
    savePct: 17,
    chatbots: 10,
    creditsPerChatbot: 2500,
    features: [
      "10 chatbots",
      "2,500 credits / month",
      "Advanced analytics",
      "Priority support",
      "Everything in Pro",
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