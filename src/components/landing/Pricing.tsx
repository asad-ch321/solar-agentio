import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";

type BillingCycle = "monthly" | "annual";

type Plan = {
  name: string;
  desc: string;
  monthly: number;
  annual: number;
  annualTotal: number;
  savePct?: number;
  features: string[];
  cta: string;
  href: string;
  highlighted?: boolean;
};

const plans: Plan[] = [
  {
    name: "Free",
    desc: "Perfect to try things out.",
    monthly: 0,
    annual: 0,
    annualTotal: 0,
    features: [
      "1 chatbot",
      "100 credits / month",
      "Website URL crawling",
      "Lead capture & dashboard",
      "CrawlBot AI branding",
    ],
    cta: "Start free",
    href: "/auth?mode=signup",
  },
  {
    name: "Pro",
    desc: "For growing teams converting real traffic.",
    monthly: 39,
    annual: 30,
    annualTotal: 360,
    savePct: 23,
    features: [
      "Unlimited chatbots",
      "5,000 credits / month",
      "Leads dashboard with CSV export",
      "Analytics & usage tracking",
      "Appearance customization",
      "Remove CrawlBot AI branding",
      "Priority support",
    ],
    cta: "Upgrade to Pro",
    href: "/auth?mode=signup&plan=pro",
    highlighted: true,
  },
  {
    name: "Business",
    desc: "For teams that need scale and collaboration.",
    monthly: 59,
    annual: 50,
    annualTotal: 600,
    savePct: 15,
    features: [
      "Everything in Pro",
      "20,000 credits / month",
      "Team seats & roles",
      "Advanced analytics",
      "Custom integrations",
      "Dedicated onboarding",
      "SLA & premium support",
    ],
    cta: "Choose Business",
    href: "/auth?mode=signup&plan=business",
  },
];

export const Pricing = () => {
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const isAnnual = cycle === "annual";

  return (
    <section id="pricing" className="bg-secondary/40 py-24">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-4xl font-bold tracking-tight md:text-5xl">
            Simple, honest pricing
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Start free. Upgrade when you're ready.
          </p>

          <div className="mt-8 inline-flex items-center rounded-full border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => setCycle("monthly")}
              className={`rounded-full px-5 py-2 text-sm font-medium transition-colors ${
                !isAnnual
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setCycle("annual")}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors ${
                isAnnual
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Annual
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  isAnnual
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-primary/10 text-primary"
                }`}
              >
                Save up to 23%
              </span>
            </button>
          </div>
        </div>

        <div className="mx-auto mt-16 grid max-w-6xl gap-6 md:grid-cols-3">
          {plans.map((p) => {
            const showAnnual = isAnnual && p.monthly > 0;
            const price = showAnnual ? p.annual : p.monthly;
            return (
              <div
                key={p.name}
                className={`relative flex flex-col rounded-2xl border p-8 ${
                  p.highlighted
                    ? "border-primary bg-card shadow-elegant"
                    : "border-border bg-card"
                }`}
              >
                {p.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-hero px-3 py-1 text-xs font-semibold text-primary-foreground shadow-glow">
                    Most popular
                  </div>
                )}
                <h3 className="font-display text-2xl font-bold">{p.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{p.desc}</p>

                <div className="mt-6 flex items-baseline gap-2">
                  {showAnnual && (
                    <span className="font-display text-2xl font-medium text-muted-foreground line-through">
                      ${p.monthly}
                    </span>
                  )}
                  <span className="font-display text-5xl font-bold">${price}</span>
                  <span className="text-muted-foreground">/month</span>
                </div>

                <div className="mt-2 min-h-[1.5rem] text-sm">
                  {p.monthly === 0 ? (
                    <span className="text-muted-foreground">Free forever</span>
                  ) : showAnnual ? (
                    <span className="text-muted-foreground">
                      Billed ${p.annualTotal}/year ·{" "}
                      <span className="font-semibold text-primary">
                        Save {p.savePct}%
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Billed monthly</span>
                  )}
                </div>

                <Button
                  className="mt-6 w-full"
                  variant={p.highlighted ? "default" : "outline"}
                  asChild
                >
                  <Link to={p.href}>{p.cta}</Link>
                </Button>

                <ul className="mt-8 space-y-3">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-3 text-sm">
                      <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};