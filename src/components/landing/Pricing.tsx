import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { PLANS, CREDIT_ADDON } from "@/lib/plans";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";

type BillingCycle = "monthly" | "annual";

export const Pricing = () => {
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const isAnnual = cycle === "annual";

  return (
    <section id="pricing" className="bg-secondary/40 py-24">
      <PaymentTestModeBanner />
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-4 text-sm font-semibold uppercase tracking-wide text-primary">
            The AI Solar Lead Generator That Converts Visitors Into Qualified Appointments
          </p>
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
                Save up to 20%
              </span>
            </button>
          </div>
        </div>

        <div className="mx-auto mt-16 grid max-w-7xl gap-6 md:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((p) => {
            const showAnnual = isAnnual && p.monthlyPrice > 0;
            const price = showAnnual ? p.annualPrice : p.monthlyPrice;
            const cta = p.id === "free" ? "Start free" : `Upgrade to ${p.name}`;
            const href = p.id === "free" ? "/auth?mode=signup" : `/auth?mode=signup&plan=${p.id}`;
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
                      ${p.monthlyPrice}
                    </span>
                  )}
                  <span className="font-display text-5xl font-bold">${price}</span>
                  <span className="text-muted-foreground">/month</span>
                </div>

                <div className="mt-2 min-h-[1.5rem] text-sm">
                  {p.monthlyPrice === 0 ? (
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
                  <Link to={href}>{cta}</Link>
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

        <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-border bg-card p-6 text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">Need more messages?</p>
          <p className="mt-2 font-display text-2xl font-bold">
            {CREDIT_ADDON.label} for ${CREDIT_ADDON.priceUsd}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            One-time top-up. Available from the billing dashboard once you're signed in.
          </p>
        </div>
      </div>
    </section>
  );
};