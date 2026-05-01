import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, CreditCard, Sparkles, Zap, Plus, ExternalLink, Loader2, AlertTriangle } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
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
import { usePaddleCheckout } from "@/hooks/usePaddleCheckout";
import { useSubscription } from "@/hooks/useSubscription";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { getPaddleEnvironment } from "@/lib/paddle";
import { toast } from "sonner";

type BillingCycle = "monthly" | "annual";

type BotUsage = { id: string; name: string; credits_used: number };
type Txn = {
  id: string;
  description: string | null;
  amount_cents: number;
  currency: string;
  status: string;
  occurred_at: string;
};

const Billing = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { profile, creditLimit, refreshProfile } = useProfile();
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [bots, setBots] = useState<BotUsage[]>([]);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [portalLoading, setPortalLoading] = useState(false);
  const isAnnual = cycle === "annual";
  const { openCheckout, loading: checkoutLoading } = usePaddleCheckout();
  const { subscription, isActive } = useSubscription(user?.id);

  // Auto-open checkout when arriving from landing pricing CTA (?plan=pro|business).
  useEffect(() => {
    const planParam = searchParams.get("plan");
    if (!user || !planParam) return;
    if (planParam === "starter" || planParam === "growth" || planParam === "pro") {
      handleSubscribe(planParam);
      // strip the param so a refresh doesn't reopen.
      const next = new URLSearchParams(searchParams);
      next.delete("plan");
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, searchParams.get("plan")]);

  // Effective plan: paid plan from subscription if active, else profile plan, else free.
  const currentPlan: PlanId = (isActive && subscription
    ? (subscription.price_id.startsWith("pro")
        ? "pro"
        : subscription.price_id.startsWith("growth")
        ? "growth"
        : "starter")
    : (profile?.plan as PlanId)) ?? "free";

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("chatbots")
        .select("id,name,credits_used")
        .order("created_at", { ascending: false });
      setBots((data as BotUsage[]) ?? []);
      const { data: t } = await supabase
        .from("transactions")
        .select("id,description,amount_cents,currency,status,occurred_at")
        .eq("user_id", user.id)
        .eq("environment", getPaddleEnvironment())
        .order("occurred_at", { ascending: false })
        .limit(20);
      setTxns((t as Txn[]) ?? []);
    })();
  }, [user, subscription?.id]);

  // Refresh profile when subscription changes (webhook updates plan).
  useEffect(() => {
    if (subscription) void refreshProfile();
  }, [subscription?.status, subscription?.price_id, refreshProfile]);

  // Detect successful checkout return → poll until webhook updates plan.
  useEffect(() => {
    if (searchParams.get("checkout") !== "success") return;
    let attempts = 0;
    const t = setInterval(async () => {
      attempts++;
      await refreshProfile();
      if (attempts >= 6) clearInterval(t);
    }, 1500);
    toast.success("Payment received — updating your plan…");
    const next = new URLSearchParams(searchParams);
    next.delete("checkout");
    setSearchParams(next, { replace: true });
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  type PaidPlanId = "starter" | "growth" | "pro";
  const handleSubscribe = async (plan: PaidPlanId) => {
    if (!user) {
      toast.error("Please sign in first");
      return;
    }
    const priceId = `${plan}_${isAnnual ? "yearly" : "monthly"}`;
    try {
      await openCheckout({
        priceId,
        customerEmail: user.email,
        customData: { userId: user.id },
      });
    } catch (e) {
      toast.error(`Checkout failed: ${(e as Error).message}`);
    }
  };

  const handleBuyCredits = async () => {
    if (!user) {
      toast.error("Please sign in first");
      return;
    }
    try {
      await openCheckout({
        priceId: "credits_10k",
        customerEmail: user.email,
        customData: { userId: user.id },
      });
    } catch (e) {
      toast.error(`Checkout failed: ${(e as Error).message}`);
    }
  };

  const handleManageSubscription = async () => {
    setPortalLoading(true);
    try {
      const env = getPaddleEnvironment();
      const { data, error } = await supabase.functions.invoke(`customer-portal?env=${env}`);
      if (error) throw error;
      const url = data?.subscriptionUrls?.[0]?.cancelSubscription
        ?? data?.subscriptionUrls?.[0]?.updateSubscriptionPaymentMethod
        ?? data?.overviewUrl;
      if (url) window.open(url, "_blank");
      else toast.error("Could not open the billing portal");
    } catch (e) {
      toast.error(`Could not open portal: ${(e as Error).message}`);
    } finally {
      setPortalLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <PaymentTestModeBanner />
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Billing</h1>
          <p className="text-muted-foreground">Manage your plan and view payment history.</p>
        </div>

        {subscription?.status === "past_due" && (
          <div className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-destructive" />
            <div className="flex-1">
              <p className="font-semibold text-destructive">Payment failed</p>
              <p className="mt-1 text-muted-foreground">
                We couldn't charge your card for this billing period. Your account has been moved to the Free plan.
                Update your payment method to restore Pro access.
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={handleManageSubscription} disabled={portalLoading}>
              Update payment
            </Button>
          </div>
        )}

        <div className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Current plan</p>
              <p className="mt-1 font-display text-2xl font-bold capitalize">
                {currentPlan}
              </p>
              {subscription && isActive && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {subscription.cancel_at_period_end
                    ? `Cancels on ${new Date(subscription.current_period_end!).toLocaleDateString()}`
                    : subscription.current_period_end
                      ? `Renews on ${new Date(subscription.current_period_end).toLocaleDateString()}`
                      : null}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="rounded-full bg-secondary px-3 py-1 text-xs font-medium uppercase tracking-wide">
                {currentPlan}
              </div>
              {subscription && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleManageSubscription}
                  disabled={portalLoading}
                >
                  {portalLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <ExternalLink className="h-3 w-3" />}
                  <span className="ml-1">Manage</span>
                </Button>
              )}
            </div>
          </div>
          <div className="mt-6 space-y-3">
            <p className="text-sm font-medium text-muted-foreground">
              Messages per chatbot this month — {creditLimit.toLocaleString()} included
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
                    onClick={() => handleSubscribe(p.id as PaidPlanId)}
                    disabled={checkoutLoading}
                  >
                    {checkoutLoading
                      ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      : <Zap className="mr-2 h-4 w-4" />}
                    {currentPlan === "free" ? `Subscribe to ${p.name}` : `Switch to ${p.name}`}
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
            <Button onClick={handleBuyCredits} disabled={checkoutLoading}>
              {checkoutLoading
                ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                : <Plus className="mr-2 h-4 w-4" />}
              Buy messages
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
              {txns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">
                    No payments yet.
                  </TableCell>
                </TableRow>
              ) : (
                txns.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(t.occurred_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-sm">{t.description ?? "Payment"}</TableCell>
                    <TableCell className="text-right text-sm font-medium">
                      {(t.amount_cents / 100).toLocaleString(undefined, {
                        style: "currency",
                        currency: t.currency || "USD",
                      })}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Billing;