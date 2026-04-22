import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "/month",
    desc: "Perfect to try things out.",
    features: [
      "1 chatbot",
      "100 credits / month",
      "Website URL crawling",
      "Lead capture & dashboard",
      "Embed on any website",
    ],
    cta: "Start free",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$30",
    period: "/month",
    desc: "For growing teams converting real traffic.",
    features: [
      "Unlimited chatbots",
      "5,000 credits / month",
      "Leads dashboard with CSV export",
      "Analytics & usage tracking",
      "Appearance customization",
      "Early access to new features",
      "Priority support",
    ],
    cta: "Upgrade to Pro",
    highlighted: true,
  },
];

export const Pricing = () => (
  <section id="pricing" className="bg-secondary/40 py-24">
    <div className="container">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-4xl font-bold tracking-tight md:text-5xl">Simple, honest pricing</h2>
        <p className="mt-4 text-lg text-muted-foreground">Start free. Upgrade when you're ready.</p>
      </div>
      <div className="mx-auto mt-16 grid max-w-4xl gap-6 md:grid-cols-2">
        {plans.map((p) => (
          <div
            key={p.name}
            className={`relative rounded-2xl border p-8 ${
              p.highlighted ? "border-primary bg-card shadow-elegant" : "border-border bg-card"
            }`}
          >
            {p.highlighted && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-hero px-3 py-1 text-xs font-semibold text-primary-foreground shadow-glow">
                Most popular
              </div>
            )}
            <h3 className="font-display text-2xl font-bold">{p.name}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{p.desc}</p>
            <div className="mt-6 flex items-baseline gap-1">
              <span className="font-display text-5xl font-bold">{p.price}</span>
              <span className="text-muted-foreground">{p.period}</span>
            </div>
            <Button className="mt-6 w-full" variant={p.highlighted ? "default" : "outline"} asChild>
              <Link to="/auth?mode=signup">{p.cta}</Link>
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
        ))}
      </div>
    </div>
  </section>
);
