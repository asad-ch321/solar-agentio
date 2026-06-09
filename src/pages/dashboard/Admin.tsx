import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, ShieldCheck, Users as UsersIcon, Bot, Crown } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const ADMIN_EMAIL = "asad1230.co@gmail.com";
const PLAN_OPTIONS = ["free", "starter", "pro", "business"];

type AdminUser = {
  id: string;
  email: string;
  full_name: string | null;
  plan: string;
  business_name: string | null;
  created_at: string;
  agent_count: number;
};

const Admin = () => {
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [savingPlanFor, setSavingPlanFor] = useState<string | null>(null);

  const isAdmin = user?.email?.toLowerCase() === ADMIN_EMAIL;

  const load = async () => {
    setLoading(true);
    const [{ data: profiles, error: pErr }, { data: bots, error: bErr }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, email, full_name, plan, business_name, created_at")
        .order("created_at", { ascending: false }),
      supabase.from("chatbots").select("user_id"),
    ]);
    if (pErr) toast.error(pErr.message);
    if (bErr) toast.error(bErr.message);
    const counts = new Map<string, number>();
    (bots ?? []).forEach((b: { user_id: string }) => {
      counts.set(b.user_id, (counts.get(b.user_id) ?? 0) + 1);
    });
    setUsers(
      (profiles ?? []).map((p) => ({
        ...(p as Omit<AdminUser, "agent_count">),
        agent_count: counts.get(p.id) ?? 0,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    if (isAdmin) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.full_name ?? "").toLowerCase().includes(q) ||
        (u.business_name ?? "").toLowerCase().includes(q)
    );
  }, [users, search]);

  const stats = useMemo(() => {
    const totalUsers = users.length;
    const totalAgents = users.reduce((s, u) => s + u.agent_count, 0);
    const paid = users.filter((u) => u.plan && u.plan !== "free").length;
    return { totalUsers, totalAgents, paid };
  }, [users]);

  const handlePlanChange = async (userId: string, newPlan: string) => {
    setSavingPlanFor(userId);
    const { error } = await supabase
      .from("profiles")
      .update({ plan: newPlan })
      .eq("id", userId);
    setSavingPlanFor(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, plan: newPlan } : u)));
    toast.success("Plan updated");
  };

  if (authLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </DashboardLayout>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold">Admin Panel</h1>
            <p className="text-sm text-muted-foreground">Manage users and their plans.</p>
          </div>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatCard icon={UsersIcon} label="Total users" value={stats.totalUsers} />
          <StatCard icon={Bot} label="Total agents" value={stats.totalAgents} />
          <StatCard icon={Crown} label="Paid users" value={stats.paid} />
        </div>

        <div className="rounded-xl border border-border bg-card">
          <div className="flex items-center gap-3 border-b border-border p-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, or business…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Refresh"}
            </Button>
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Business</TableHead>
                  <TableHead className="text-center">Agents</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    </TableCell>
                  </TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                      No users found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="font-medium">{u.full_name || "—"}</div>
                        <div className="text-xs text-muted-foreground">{u.email}</div>
                      </TableCell>
                      <TableCell className="text-sm">{u.business_name || "—"}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">{u.agent_count}</Badge>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={u.plan ?? "free"}
                          onValueChange={(v) => handlePlanChange(u.id, v)}
                          disabled={savingPlanFor === u.id}
                        >
                          <SelectTrigger className="h-8 w-32 capitalize">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PLAN_OPTIONS.map((p) => (
                              <SelectItem key={p} value={p} className="capitalize">
                                {p}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(u.created_at).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

const StatCard = ({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
}) => (
  <div className="rounded-xl border border-border bg-card p-4">
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-xl font-semibold">{value.toLocaleString()}</div>
      </div>
    </div>
  </div>
);

export default Admin;