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

const Billing = () => {
  const { profile, creditLimit } = useProfile();
  const [showUpgrade, setShowUpgrade] = useState(false);
  const used = profile?.credits_used ?? 0;
  const pct = Math.min(100, (used / creditLimit) * 100);
  const isPro = profile?.plan === "pro";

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
                {profile?.plan ?? "free"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {isPro ? "$25 / month — 5,000 credits" : "Free — 100 credits / month"}
              </p>
            </div>
            <div className="rounded-full bg-secondary px-3 py-1 text-xs font-medium uppercase tracking-wide">
              {isPro ? "Pro" : "Free"}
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

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="font-display text-lg font-semibold">Free</h3>
            <p className="mt-1 font-display text-3xl font-bold">$0<span className="text-base font-normal text-muted-foreground">/mo</span></p>
            <ul className="mt-4 space-y-2 text-sm">
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> 100 messages / month</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Unlimited chatbots</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Lead capture</li>
            </ul>
            {!isPro && (
              <Button variant="outline" className="mt-6 w-full" disabled>
                Current plan
              </Button>
            )}
          </div>

          <div className="relative rounded-xl border-2 border-primary bg-card p-6 shadow-elegant">
            <div className="absolute -top-3 left-6 rounded-full bg-gradient-hero px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary-foreground">
              Recommended
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <h3 className="font-display text-lg font-semibold">Pro</h3>
            </div>
            <p className="mt-1 font-display text-3xl font-bold">$25<span className="text-base font-normal text-muted-foreground">/mo</span></p>
            <ul className="mt-4 space-y-2 text-sm">
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> 5,000 messages / month</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Priority AI responses</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Advanced analytics</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Custom appearance</li>
            </ul>
            <Button
              className="mt-6 w-full"
              onClick={() => setShowUpgrade(true)}
              disabled={isPro}
            >
              <Zap className="mr-2 h-4 w-4" />
              {isPro ? "Current plan" : "Upgrade to Pro"}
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
            <DialogTitle>Upgrade to Pro</DialogTitle>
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