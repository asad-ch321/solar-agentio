import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bot, Plus, Zap, Sparkles, MessageSquare, Users, TrendingUp, AlertTriangle } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const ensureArray = <T,>(value: T[] | null | undefined) => (Array.isArray(value) ? value : []);

type Chatbot = {
  id: string;
  name: string;
  welcome_message: string;
  is_active: boolean;
  created_at: string;
  credits_used: number;
};

const Dashboard = () => {
  const { user } = useAuth();
  const { profile, creditLimit } = useProfile();
  const [bots, setBots] = useState<Chatbot[]>([]);
  const [messages, setMessages] = useState<{ chatbot_id: string; created_at: string }[]>([]);
  const [leadsCount, setLeadsCount] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    let active = true;

    (async () => {
      setLoading(true);
      setLoadError(null);

      try {
        const { data: botData, error: botError } = await supabase
          .from("chatbots")
          .select("id,name,welcome_message,is_active,created_at,credits_used")
          .order("created_at", { ascending: false });

        if (botError) throw botError;

        const botList = ensureArray(botData as Chatbot[] | null | undefined);
        if (!active) return;
        setBots(botList);

        const ids = botList.map((b) => b.id);
        if (ids.length === 0) {
          setMessages([]);
          setLeadsCount({});
          return;
        }

        const since = new Date();
        since.setDate(since.getDate() - 30);

        const [{ data: msgData, error: msgError }, { data: leadData, error: leadError }] = await Promise.all([
          supabase
            .from("messages")
            .select("chatbot_id,created_at")
            .in("chatbot_id", ids)
            .gte("created_at", since.toISOString()),
          supabase.from("leads").select("chatbot_id").in("chatbot_id", ids),
        ]);

        if (!active) return;
        if (msgError) throw msgError;
        if (leadError) throw leadError;

        setMessages(ensureArray(msgData as { chatbot_id: string; created_at: string }[] | null | undefined));
        const counts: Record<string, number> = {};
        ensureArray(leadData as { chatbot_id: string }[] | null | undefined).forEach((lead) => {
          counts[lead.chatbot_id] = (counts[lead.chatbot_id] ?? 0) + 1;
        });
        setLeadsCount(counts);
      } catch (error) {
        if (!active) return;
        console.error("Failed to load dashboard data", error);
        setBots([]);
        setMessages([]);
        setLeadsCount({});
        setLoadError("We couldn't load your chatbot data right now.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [user]);

  const totalMessages30d = messages.length;
  const totalLeads = Object.values(leadsCount).reduce((a, b) => a + b, 0);

  const dailySeries = useMemo(() => {
    const days: { date: string; messages: number }[] = [];
    const map = new Map<string, number>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      map.set(key, 0);
    }
    messages.forEach((m) => {
      const key = m.created_at.slice(0, 10);
      if (map.has(key)) map.set(key, (map.get(key) ?? 0) + 1);
    });
    map.forEach((v, k) =>
      days.push({ date: k.slice(5), messages: v })
    );
    return days;
  }, [messages]);

  const perBotSeries = useMemo(() => {
    const counts: Record<string, number> = {};
    messages.forEach((m) => {
      counts[m.chatbot_id] = (counts[m.chatbot_id] ?? 0) + 1;
    });
    return bots.map((b) => ({ name: b.name, messages: counts[b.id] ?? 0 }));
  }, [bots, messages]);

  const totalUsed = bots.reduce((sum, b) => sum + (b.credits_used ?? 0), 0);
  const totalLimit = bots.length * creditLimit;
  const pct = totalLimit > 0 ? Math.min(100, (totalUsed / totalLimit) * 100) : 0;
  const anyExhausted = bots.some((b) => (b.credits_used ?? 0) >= creditLimit);
  const anyWarning = bots.some((b) => {
    const u = b.credits_used ?? 0;
    return u / creditLimit >= 0.8 && u < creditLimit;
  });
  const isFree = profile?.plan === "free" || !profile?.plan;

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
                <p className="text-sm text-muted-foreground">Messages used this month (all chatbots)</p>
                <p className="font-display text-xl font-semibold">
                  {totalUsed.toLocaleString()} / {totalLimit.toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">{creditLimit.toLocaleString()} messages per chatbot</p>
              </div>
            </div>
            <div className="rounded-full bg-secondary px-3 py-1 text-xs font-medium uppercase tracking-wide">
              {profile?.plan ?? "free"} plan
            </div>
          </div>
          <Progress value={pct} className="mt-4" />
          {anyWarning && !anyExhausted && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertTriangle className="h-4 w-4" />
              <span>One or more chatbots have used 80%+ of their messages.</span>
            </div>
          )}
          {anyExhausted && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gradient-hero p-4 text-primary-foreground">
              <div className="flex items-center gap-3">
                <Sparkles className="h-5 w-5" />
                <div>
                  <p className="font-semibold">A chatbot is out of messages</p>
                  <p className="text-sm opacity-90">
                    {isFree ? "Upgrade to Pro for 3,000 messages per chatbot." : "Add 10,000 extra messages for $5."}
                  </p>
                </div>
              </div>
              <Button variant="secondary" size="sm" asChild>
                <Link to="/dashboard/billing">{isFree ? "Upgrade to Pro" : "Buy messages"}</Link>
              </Button>
            </div>
          )}
        </div>

        {bots.length > 0 && (
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MessageSquare className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Messages (30d)</p>
                  <p className="font-display text-xl font-semibold">{totalMessages30d.toLocaleString()}</p>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total leads</p>
                  <p className="font-display text-xl font-semibold">{totalLeads.toLocaleString()}</p>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Active chatbots</p>
                  <p className="font-display text-xl font-semibold">
                    {bots.filter((b) => b.is_active).length} / {bots.length}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {bots.length > 0 && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="mb-4 font-display text-sm font-semibold">Messages — last 30 days</h3>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dailySeries} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} interval={4} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                    <Line type="monotone" dataKey="messages" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="mb-4 font-display text-sm font-semibold">Messages by chatbot</h3>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={perBotSeries} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="messages" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">Loading…</div>
        ) : loadError ? (
          <div className="rounded-xl border border-dashed border-border p-12 text-center">
            <h3 className="font-display text-lg font-semibold">Dashboard unavailable</h3>
            <p className="mt-1 text-sm text-muted-foreground">{loadError}</p>
          </div>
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