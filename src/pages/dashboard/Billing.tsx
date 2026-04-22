import { useState } from "react";
import { Check, CreditCard, Sparkles, Zap } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useProfile } from "@/hooks/useProfile";

type BillingCycle = "monthly" | "annual";

type PlanCard = {
  id: "free" | "pro" | "business";
  name: string;
  monthly: number;
  annual: number; // per-month when billed annually
  annualTotal: number;
  savePct?: number;
  features: string[];
  highlighted?: boolean;
};

const PLANS: PlanCard[] = [
  {
    id: "free",
    name: "Free",
    monthly: 0,
    annual: 0,
    annualTotal: 0,
    features: [
      "1 chatbot",
      "100 credits / month",
      "Website URL crawling",
      "Lead capture & dashboard",
      "CrawlBot AI branding (cannot remove)",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    monthly: 39,
    annual: 30,
    annualTotal: 360,
    savePct: 23,
    features: [
      "5 chatbots",
      "5,000 credits / month",
      "Leads dashboard with CSV export",
      "Analytics & usage tracking",
      "Appearance customization",
      "Remove CrawlBot AI branding",
      "Priority support",
    ],
    highlighted: true,
  },
  {
    id: "business",
    name: "Business",
    monthly: 59,
    annual: 50,
    annualTotal: 600,
    savePct: 15,
    features: [
      "10 chatbots",
      "15,000 credits / month",
      "Everything in Pro",
      "Early access to new features",
      "Priority support",
    ],
  },
];

const Billing = () => {
  const { profile, creditLimit } = useProfile();
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [targetPlan, setTargetPlan] = useState<"pro" | "business">("pro");
  const used = profile?.credits_used ?? 0;
  const pct = Math.min(100, (used / creditLimit) * 100);
  const currentPlan = profile?.plan ?? "free";
  const isAnnual = cycle === "annual";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Billing</h1>
          <p className="text-muted-foreground">Manage your plan and view payment history.</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Current plan</p>
              <p className="mt-1 font-display text-2xl font-bold capitalize">
                {currentPlan}
              </p>
            </div>
            <div className="rounded-full bg-secondary px-3 py-1 text-xs font-medium uppercase tracking-wide">
              {currentPlan}
            </div>
          </div>
          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Credits used this month</span>
              <span className="font-medium">{used.toLocaleString()} / {creditLimit.toLocaleString()}</span>
            </div>
            <Progress value={pct} />
          </div>
        </div>

        <div className="flex justify-center">
          <div className="inline-flex items-center rounded-full border border-border bg-card p-1">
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

        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => {
            const isCurrent = currentPlan === p.id;
            const showAnnual = isAnnual && p.monthly > 0;
            const price = showAnnual ? p.annual : p.monthly;
            const isPaid = p.id !== "free";
            return (
              <div
                key={p.id}
                className={`relative flex flex-col rounded-xl border bg-card p-6 ${
                  p.highlighted ? "border-2 border-primary shadow-elegant" : "border-border"
                }`}
              >
                {p.highlighted && (
                  <div className="absolute -top-3 left-6 rounded-full bg-gradient-hero px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary-foreground">
                    Recommended
                  </div>
                )}
                <div className="flex items-center gap-2">
                  {p.highlighted && <Sparkles className="h-4 w-4 text-primary" />}
                  <h3 className="font-display text-lg font-semibold">{p.name}</h3>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  {showAnnual && (
                    <span className="font-display text-xl font-medium text-muted-foreground line-through">
                      ${p.monthly}
                    </span>
                  )}
                  <span className="font-display text-3xl font-bold">${price}</span>
                  <span className="text-base font-normal text-muted-foreground">/mo</span>
                </div>
                <div className="mt-1 min-h-[1.25rem] text-xs">
                  {p.monthly === 0 ? (
                    <span className="text-muted-foreground">Free forever</span>
                  ) : showAnnual ? (
                    <span className="text-muted-foreground">
                      ${p.annualTotal}/year ·{" "}
                      <span className="font-semibold text-primary">Save {p.savePct}%</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Billed monthly</span>
                  )}
                </div>
                <ul className="mt-4 space-y-2 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {isCurrent ? (
                  <Button variant="outline" className="mt-6 w-full" disabled>
                    Current plan
                  </Button>
                ) : isPaid ? (
                  <Button
                    className="mt-6 w-full"
                    variant={p.highlighted ? "default" : "outline"}
                    onClick={() => {
                      setTargetPlan(p.id as "pro" | "business");
                      setShowUpgrade(true);
                    }}
                  >
                    <Zap className="mr-2 h-4 w-4" />
                    Upgrade to {p.name}
                  </Button>
                ) : (
                  <Button variant="outline" className="mt-6 w-full" disabled>
                    Free plan
                  </Button>
                )}
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          <div className="mb-4 flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-muted-foreground" />
            <h3 className="font-display text-lg font-semibold">Payment history</h3>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">
                  No payments yet.
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>

      <Dialog open={showUpgrade} onOpenChange={setShowUpgrade}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Upgrade to {targetPlan === "pro" ? "Pro" : "Business"} ({isAnnual ? "annual" : "monthly"})
            </DialogTitle>
            <DialogDescription>
              Paid plans are launching soon. We'll email you the moment Pro checkout is live so you can keep your spot.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUpgrade(false)}>Got it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Billing;