import { useEffect, useState } from "react";
import { Check, CreditCard, Sparkles, Zap, Plus } from "lucide-react";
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
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PLANS, CREDIT_ADDON, type PlanId } from "@/lib/plans";

type BillingCycle = "monthly" | "annual";

type BotUsage = { id: string; name: string; credits_used: number };

const Billing = () => {
  const { user } = useAuth();
  const { profile, creditLimit } = useProfile();
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [showAddon, setShowAddon] = useState(false);
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [targetPlan, setTargetPlan] = useState<"pro" | "business">("pro");
  const [bots, setBots] = useState<BotUsage[]>([]);
  const currentPlan = profile?.plan ?? "free";
  const isAnnual = cycle === "annual";

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("chatbots")
        .select("id,name,credits_used")
        .order("created_at", { ascending: false });
      setBots((data as BotUsage[]) ?? []);
    })();
  }, [user]);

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
          <div className="mt-6 space-y-3">
            <p className="text-sm font-medium text-muted-foreground">
              Credits per chatbot this month — {creditLimit.toLocaleString()} included
            </p>
            {bots.length === 0 ? (
              <p className="text-sm text-muted-foreground">No chatbots yet.</p>
            ) : (
              <div className="space-y-2">
                {bots.map((b) => {
                  const pct = Math.min(100, (b.credits_used / creditLimit) * 100);
                  const warn = pct >= 80;
                  return (
                    <div key={b.id}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium">{b.name}</span>
                        <span className={warn ? "text-destructive font-semibold" : "text-muted-foreground"}>
                          {b.credits_used.toLocaleString()} / {creditLimit.toLocaleString()}
                        </span>
                      </div>
                      <Progress value={pct} className="h-1.5" />
                    </div>
                  );
                })}
              </div>
            )}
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
            const showAnnual = isAnnual && p.monthlyPrice > 0;
            const price = showAnnual ? p.annualPrice : p.monthlyPrice;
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
                      ${p.monthlyPrice}
                    </span>
                  )}
                  <span className="font-display text-3xl font-bold">${price}</span>
                  <span className="text-base font-normal text-muted-foreground">/mo</span>
                </div>
                <div className="mt-1 min-h-[1.25rem] text-xs">
                  {p.monthlyPrice === 0 ? (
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
                      setTargetPlan(p.id as Exclude<PlanId, "free">);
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
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Plus className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-lg font-semibold">{CREDIT_ADDON.label}</p>
                <p className="text-sm text-muted-foreground">
                  One-time top-up — ${CREDIT_ADDON.priceUsd}. Distributed across your chatbots.
                </p>
              </div>
            </div>
            <Button onClick={() => setShowAddon(true)}>
              <Plus className="mr-2 h-4 w-4" /> Buy credits
            </Button>
          </div>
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

      <Dialog open={showAddon} onOpenChange={setShowAddon}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{CREDIT_ADDON.label} — ${CREDIT_ADDON.priceUsd}</DialogTitle>
            <DialogDescription>
              Credit top-ups are launching soon. We'll email you the moment one-click purchase is live.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddon(false)}>Got it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Billing;