import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bot, Plus, Zap, Sparkles } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";

type Chatbot = {
  id: string;
  name: string;
  welcome_message: string;
  is_active: boolean;
  created_at: string;
};

const Dashboard = () => {
  const { user } = useAuth();
  const { profile, creditLimit } = useProfile();
  const [bots, setBots] = useState<Chatbot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("chatbots")
        .select("id,name,welcome_message,is_active,created_at")
        .order("created_at", { ascending: false });
      setBots((data as Chatbot[]) ?? []);
      setLoading(false);
    })();
  }, [user]);

  const used = profile?.credits_used ?? 0;
  const pct = Math.min(100, (used / creditLimit) * 100);
  const exhausted = used >= creditLimit;
  const isFree = profile?.plan !== "pro";

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">My Chatbots</h1>
            <p className="text-muted-foreground">Manage and deploy your AI assistants.</p>
          </div>
          <Button asChild>
            <Link to="/dashboard/new"><Plus className="mr-2 h-4 w-4" /> New Chatbot</Link>
          </Button>
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Zap className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Credits used this month</p>
                <p className="font-display text-xl font-semibold">{used.toLocaleString()} / {creditLimit.toLocaleString()}</p>
              </div>
            </div>
            <div className="rounded-full bg-secondary px-3 py-1 text-xs font-medium uppercase tracking-wide">
              {profile?.plan ?? "free"} plan
            </div>
          </div>
          <Progress value={pct} className="mt-4" />
          {exhausted && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gradient-hero p-4 text-primary-foreground">
              <div className="flex items-center gap-3">
                <Sparkles className="h-5 w-5" />
                <div>
                  <p className="font-semibold">You're out of credits</p>
                  <p className="text-sm opacity-90">
                    {isFree ? "Upgrade to Pro for 5,000 credits/month." : "Add a 1,000-credit pack for $5."}
                  </p>
                </div>
              </div>
              <Button variant="secondary" size="sm">{isFree ? "Upgrade to Pro" : "Buy credits"}</Button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">Loading…</div>
        ) : bots.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-12 text-center">
            <Bot className="mx-auto h-10 w-10 text-muted-foreground" />
            <h3 className="mt-4 font-display text-lg font-semibold">No chatbots yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">Create your first chatbot in less than a minute.</p>
            <Button className="mt-4" asChild>
              <Link to="/dashboard/new"><Plus className="mr-2 h-4 w-4" /> Create chatbot</Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {bots.map((b) => (
              <Link
                key={b.id}
                to={`/dashboard/chatbot/${b.id}`}
                className="group rounded-xl border border-border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-elegant"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-hero">
                    <Bot className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${b.is_active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                    {b.is_active ? "Active" : "Inactive"}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold">{b.name}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{b.welcome_message}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;