import { useEffect, useMemo, useState } from "react";
import { Download, Loader2, Users, Trash2 } from "lucide-react";
import * as XLSX from "xlsx";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

type Bot = { id: string; name: string };
type Lead = {
  id: string;
  chatbot_id: string;
  name: string;
  email: string;
  phone: string | null;
  extras: Record<string, string> | null;
  created_at: string;
  unanswered_question: string | null;
  needs_followup: boolean;
  status: string;
};

const Leads = () => {
  const { user } = useAuth();
  const [bots, setBots] = useState<Bot[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: botData }, { data: leadData }] = await Promise.all([
        supabase.from("chatbots").select("id,name").order("created_at", { ascending: false }),
        supabase
          .from("leads")
          .select("id,chatbot_id,name,email,phone,extras,created_at,unanswered_question,needs_followup,status")
          .order("created_at", { ascending: false }),
      ]);
      setBots((botData as Bot[]) ?? []);
      setLeads((leadData as Lead[]) ?? []);
      setLoading(false);
    })();
  }, [user]);

  const botName = useMemo(() => {
    const m = new Map<string, string>();
    bots.forEach((b) => m.set(b.id, b.name));
    return m;
  }, [bots]);

  const filtered = useMemo(
    () => (filter === "all" ? leads : leads.filter((l) => l.chatbot_id === filter)),
    [leads, filter]
  );

  const exportXlsx = () => {
    if (filtered.length === 0) {
      toast.error("No leads to export");
      return;
    }
    // Build the union of extra-field keys present across the filtered leads
    // so the spreadsheet stays compact yet captures every collected field.
    const extraKeys = new Set<string>();
    filtered.forEach((l) => {
      if (l.extras) Object.keys(l.extras).forEach((k) => extraKeys.add(k));
    });
    const extras = Array.from(extraKeys);
    const prettyExtra = (k: string) =>
      k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

    const rows = filtered.map((l) => {
      const row: Record<string, string> = {
        Name: l.name,
        Email: l.email,
        Phone: l.phone ?? "",
      };
      extras.forEach((k) => {
        row[prettyExtra(k)] = (l.extras && l.extras[k]) ?? "";
      });
      row["Chatbot"] = botName.get(l.chatbot_id) ?? "—";
      row["Needs Follow Up"] = l.needs_followup ? "Yes" : "No";
      row["Question"] = l.unanswered_question ?? "";
      row["Status"] = l.status;
      row["Date"] = new Date(l.created_at).toLocaleString();
      return row;
    });

    const headers = [
      "Name",
      "Email",
      "Phone",
      ...extras.map(prettyExtra),
      "Chatbot",
      "Needs Follow Up",
      "Question",
      "Status",
      "Date",
    ];

    const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
    // Auto-size columns based on the longest value per column.
    ws["!cols"] = headers.map((h) => {
      const maxLen = Math.max(
        h.length,
        ...rows.map((r) => String(r[h] ?? "").length)
      );
      return { wch: Math.min(Math.max(maxLen + 2, 10), 50) };
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Leads");
    XLSX.writeFile(wb, `leads-${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("Leads exported");
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this lead?")) return;
    const { error } = await supabase.from("leads").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setLeads((prev) => prev.filter((l) => l.id !== id));
    toast.success("Lead deleted");
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold">Leads</h1>
            <p className="text-muted-foreground">
              Visitors who shared their contact info before chatting.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="All chatbots" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All chatbots</SelectItem>
                {bots.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={exportXlsx} variant="outline">
              <Download className="mr-2 h-4 w-4" /> Export Excel
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-12 text-center">
            <Users className="mx-auto h-10 w-10 text-muted-foreground" />
            <h3 className="mt-4 font-display text-lg font-semibold">No leads yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Once visitors interact with your chatbot, their contact info will appear here.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Extra info</TableHead>
                  <TableHead>Chatbot</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-medium">
                      <div>{l.name}</div>
                      {l.unanswered_question && (
                        <div className="mt-1 max-w-xs text-xs text-muted-foreground">
                          Asked: "{l.unanswered_question}"
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <a
                        href={`mailto:${l.email}`}
                        className="text-primary hover:underline"
                      >
                        {l.email}
                      </a>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {l.phone ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {l.extras && Object.keys(l.extras).length > 0 ? (
                        <div className="space-y-0.5 text-xs">
                          {Object.entries(l.extras).slice(0, 3).map(([k, v]) => (
                            <div key={k}>
                              <span className="font-medium">
                                {k.replace(/_/g, " ")}:
                              </span>{" "}
                              {v}
                            </div>
                          ))}
                        </div>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {botName.get(l.chatbot_id) ?? "—"}
                    </TableCell>
                    <TableCell>
                      {l.needs_followup ? (
                        <Badge variant="destructive">Needs follow up</Badge>
                      ) : (
                        <Badge variant="secondary">New</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(l.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => remove(l.id)}
                        aria-label="Delete lead"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Leads;