import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CheckCircle2, Copy, Download, Globe, Loader2, MessageSquare, RefreshCw, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ChatTester } from "@/components/dashboard/ChatTester";
import { useProfile } from "@/hooks/useProfile";
import { AppearanceEditor } from "@/components/dashboard/appearance/AppearanceEditor";
import { LeadFieldsEditor } from "@/components/dashboard/LeadFieldsEditor";
import {
  Appearance,
  DEFAULT_APPEARANCE,
  LeadField,
  isPro as isProPlan,
  normalizeAppearance,
  normalizeLeadFields,
} from "@/lib/chatbot-config";

type Bot = {
  id: string;
  user_id: string;
  name: string;
  welcome_message: string;
  faq_data: string;
  is_active: boolean;
  appearance: Appearance;
  lead_fields: LeadField[];
  source_url: string | null;
  last_crawled_at: string | null;
  crawl_status: string;
};

type Lead = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  extras: Record<string, string> | null;
  created_at: string;
  unanswered_question: string | null;
  needs_followup: boolean;
  status: string;
};

type Message = { created_at: string };

const csvEscape = (v: string) => `"${v.replace(/"/g, '""')}"`;

const ChatbotDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useProfile();
  const [bot, setBot] = useState<Bot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [crawling, setCrawling] = useState(false);
  const [siteUrl, setSiteUrl] = useState("");
  const [crawlPages, setCrawlPages] = useState<number | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data, error } = await supabase.from("chatbots").select("*").eq("id", id).maybeSingle();
      if (error || !data) {
        toast.error("Chatbot not found");
        navigate("/dashboard");
        return;
      }
      const raw = data as any;
      const normalized: Bot = {
        ...raw,
        appearance: normalizeAppearance(raw.appearance),
        lead_fields: normalizeLeadFields(raw.lead_fields),
      };
      setBot(normalized);
      setSiteUrl(normalized.source_url ?? "");
      const since = new Date();
      since.setDate(since.getDate() - 30);
      const [{ data: leadData }, { data: msgData }] = await Promise.all([
        supabase
          .from("leads")
          .select("id,name,email,phone,extras,created_at,unanswered_question,needs_followup,status")
          .eq("chatbot_id", id)
          .order("created_at", { ascending: false }),
        supabase
          .from("messages")
          .select("created_at")
          .eq("chatbot_id", id)
          .gte("created_at", since.toISOString()),
      ]);
      setLeads((leadData as Lead[]) ?? []);
      setMessages((msgData as Message[]) ?? []);
      setLoading(false);
    })();
  }, [id, navigate]);

  const save = async () => {
    if (!bot) return;
    setSaving(true);
    const { error } = await supabase
      .from("chatbots")
      .update({
        name: bot.name,
        welcome_message: bot.welcome_message,
        is_active: bot.is_active,
        appearance: bot.appearance as any,
        lead_fields: bot.lead_fields as any,
      })
      .eq("id", bot.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Saved");
  };

  const retrain = async () => {
    if (!bot) return;
    const url = siteUrl.trim();
    if (!url) {
      toast.error("Please enter a website URL first.");
      return;
    }
    setCrawling(true);
    setCrawlPages(null);
    try {
      const { data, error } = await supabase.functions.invoke("crawl-site", {
        body: { url },
      });
      if (error) {
        const ctx = (error as { context?: Response }).context;
        let msg = error.message || "Failed to crawl site";
        try {
          if (ctx) {
            const j = await ctx.clone().json();
            if (j?.error) msg = j.error;
          }
        } catch { /* ignore */ }
        toast.error(msg);
        return;
      }
      if (!data?.text) {
        toast.error("No content extracted from the site");
        return;
      }
      const now = new Date().toISOString();
      const sourceUrl = data.source_url ?? url;
      const pageCount = data.pages_crawled ?? 1;
      const { error: upErr } = await supabase
        .from("chatbots")
        .update({
          faq_data: data.text,
          source_url: sourceUrl,
          last_crawled_at: now,
          crawl_status: "ready",
        })
        .eq("id", bot.id);
      if (upErr) {
        toast.error(upErr.message);
        return;
      }
      setBot({
        ...bot,
        faq_data: data.text,
        source_url: sourceUrl,
        last_crawled_at: now,
        crawl_status: "ready",
      });
      setCrawlPages(pageCount);
      toast.success(`AI re-trained on ${pageCount} page${pageCount === 1 ? "" : "s"} (${(data.length ?? data.text.length).toLocaleString()} characters).`);
    } finally {
      setCrawling(false);
    }
  };

  const exportLeadsCsv = () => {
    if (leads.length === 0) {
      toast.error("No leads to export");
      return;
    }
    const header = ["Name", "Email", "Phone", "Date"];
    const rows = leads.map((l) => [
      l.name,
      l.email,
      l.phone ?? "",
      new Date(l.created_at).toISOString(),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map(csvEscape).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-${bot?.name ?? "chatbot"}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const dailyMessages = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      map.set(d.toISOString().slice(0, 10), 0);
    }
    messages.forEach((m) => {
      const k = m.created_at.slice(0, 10);
      if (map.has(k)) map.set(k, (map.get(k) ?? 0) + 1);
    });
    return Array.from(map.entries()).map(([k, v]) => ({ date: k.slice(5), messages: v }));
  }, [messages]);

  const updateAppearance = (patch: Partial<Appearance>) => {
    if (!bot) return;
    setBot({ ...bot, appearance: { ...bot.appearance, ...patch } });
  };

  const remove = async () => {
    if (!bot || !confirm("Delete this chatbot? This cannot be undone.")) return;
    const { error } = await supabase.from("chatbots").delete().eq("id", bot.id);
    if (error) return toast.error(error.message);
    toast.success("Chatbot deleted");
    navigate("/dashboard");
  };

  if (loading || !bot) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  const embed = `<script src="${window.location.origin}/embed.js" data-bot-id="${bot.id}" async></script>`;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">{bot.name}</h1>
            <p className="text-sm text-muted-foreground">ID: {bot.id}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Switch checked={bot.is_active} onCheckedChange={(v) => setBot({ ...bot, is_active: v })} />
              <span className="text-sm text-muted-foreground">Active</span>
            </div>
            <Button variant="outline" size="sm" onClick={remove}>
              <Trash2 className="mr-2 h-4 w-4" /> Delete
            </Button>
          </div>
        </div>

        <Tabs defaultValue="settings">
          <TabsList>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="test">Test chat</TabsTrigger>
            <TabsTrigger value="appearance">Appearance</TabsTrigger>
            <TabsTrigger value="leads">Leads</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="embed">Embed code</TabsTrigger>
          </TabsList>

          <TabsContent value="settings" className="mt-6 space-y-6 rounded-xl border border-border bg-card p-6">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={bot.name} onChange={(e) => setBot({ ...bot, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Welcome message</Label>
              <Input value={bot.welcome_message} onChange={(e) => setBot({ ...bot, welcome_message: e.target.value })} />
            </div>
            <div className="space-y-3">
              <Label htmlFor="site-url">
                <span className="inline-flex items-center gap-2">
                  <Globe className="h-4 w-4" /> Website URL (knowledge source)
                </span>
              </Label>
              <div className="flex gap-2">
                <Input
                  id="site-url"
                  type="url"
                  placeholder="https://yourcompany.com"
                  value={siteUrl}
                  onChange={(e) => setSiteUrl(e.target.value)}
                  disabled={crawling}
                />
                <Button type="button" onClick={retrain} disabled={crawling || !siteUrl.trim()}>
                  {crawling ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Re-training…</>
                  ) : (
                    <><RefreshCw className="mr-2 h-4 w-4" /> Re-train AI</>
                  )}
                </Button>
              </div>
              {crawling && (
                <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Crawling your website and reading multiple pages… This usually takes 10–20 seconds.</span>
                </div>
              )}
              {bot.crawl_status === "ready" && bot.faq_data ? (
                <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                  <div>
                    AI is trained on{" "}
                    {crawlPages !== null && (
                      <><span className="font-semibold">{crawlPages}</span> page{crawlPages === 1 ? "" : "s"} (</>
                    )}
                    <span className="font-semibold">{bot.faq_data.length.toLocaleString()}</span> characters
                    {crawlPages !== null && <>)</>}
                    {bot.source_url ? <> from <span className="font-mono">{bot.source_url}</span></> : null}.
                    {bot.last_crawled_at && (
                      <> Last updated {new Date(bot.last_crawled_at).toLocaleString()}.</>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Enter your website URL and click <strong>Re-train AI</strong> to update what the chatbot knows.
                </p>
              )}
            </div>
            <div className="flex justify-end">
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save changes
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="test" className="mt-6">
            <p className="mb-3 text-sm text-muted-foreground">
              Try your chatbot in real time. Each message uses 1 credit.
            </p>
            <ChatTester
              chatbotId={bot.id}
              welcome={bot.welcome_message}
              businessName={profile?.business_name ?? bot.name}
            />
          </TabsContent>

          <TabsContent value="appearance" className="mt-6 space-y-6 rounded-xl border border-border bg-card p-6">
            <div>
              <h3 className="font-display text-lg font-semibold">Widget appearance</h3>
              <p className="text-sm text-muted-foreground">
                Customize how the embedded chat looks on your website.
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Primary color</Label>
                <div className="flex items-center gap-3">
                  <Input
                    type="color"
                    value={bot.appearance.primary_color}
                    onChange={(e) => updateAppearance({ primary_color: e.target.value })}
                    className="h-10 w-16 cursor-pointer p-1"
                  />
                  <Input
                    value={bot.appearance.primary_color}
                    onChange={(e) => updateAppearance({ primary_color: e.target.value })}
                    placeholder="#1a3a8f"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Theme</Label>
                <Select
                  value={bot.appearance.theme}
                  onValueChange={(v) => updateAppearance({ theme: v as Appearance["theme"] })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">Light</SelectItem>
                    <SelectItem value="dark">Dark</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Position</Label>
                <Select
                  value={bot.appearance.position}
                  onValueChange={(v) => updateAppearance({ position: v as Appearance["position"] })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bottom-right">Bottom right</SelectItem>
                    <SelectItem value="bottom-left">Bottom left</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Header text</Label>
                <Input
                  value={bot.appearance.header_text}
                  onChange={(e) => updateAppearance({ header_text: e.target.value })}
                  placeholder={bot.name}
                  maxLength={60}
                />
                <p className="text-xs text-muted-foreground">
                  Shown at the top of the widget. Defaults to chatbot name when empty.
                </p>
              </div>
            </div>
            <div
              className="rounded-lg border border-border p-4"
              style={{
                background: bot.appearance.theme === "dark" ? "#0f172a" : "#f8fafc",
              }}
            >
              <div
                className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white"
                style={{ background: bot.appearance.primary_color }}
              >
                {bot.appearance.header_text || bot.name}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Live color preview</p>
            </div>
            <div className="flex justify-end">
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save appearance
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="leads" className="mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold">Leads for this chatbot</h3>
                <p className="text-sm text-muted-foreground">{leads.length} total</p>
              </div>
              <Button onClick={exportLeadsCsv} variant="outline" size="sm">
                <Download className="mr-2 h-4 w-4" /> Export CSV
              </Button>
            </div>
            {leads.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-12 text-center">
                <Users className="mx-auto h-10 w-10 text-muted-foreground" />
                <h3 className="mt-4 font-display text-lg font-semibold">No leads yet</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Visitor info will show up here once people start chatting.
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
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leads.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="font-medium">
                          <div>{l.name}</div>
                          {l.unanswered_question && (
                            <div className="mt-1 text-xs text-muted-foreground">
                              Asked: "{l.unanswered_question}"
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <a href={`mailto:${l.email}`} className="text-primary hover:underline">
                            {l.email}
                          </a>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{l.phone ?? "—"}</TableCell>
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
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          <TabsContent value="analytics" className="mt-6 space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-border bg-card p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Messages (30d)</p>
                    <p className="font-display text-xl font-semibold">{messages.length}</p>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Visitors (leads)</p>
                    <p className="font-display text-xl font-semibold">{leads.length}</p>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Avg msgs / visitor</p>
                    <p className="font-display text-xl font-semibold">
                      {leads.length > 0 ? (messages.length / leads.length).toFixed(1) : "0"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="mb-4 font-display text-sm font-semibold">Messages — last 30 days</h3>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyMessages} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} interval={4} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="messages" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="embed" className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6">
            <div>
              <h3 className="font-display text-lg font-semibold">Embed on your website</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Paste this snippet just before the closing <code className="rounded bg-muted px-1 py-0.5 text-xs">&lt;/body&gt;</code> tag.
              </p>
            </div>
            <div className="relative rounded-lg bg-foreground p-4 font-mono text-sm text-background">
              <code className="break-all">{embed}</code>
              <Button
                size="sm"
                variant="secondary"
                className="absolute right-2 top-2"
                onClick={() => {
                  navigator.clipboard.writeText(embed);
                  toast.success("Copied to clipboard");
                }}
              >
                <Copy className="mr-2 h-3 w-3" /> Copy
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              The chat widget will appear in the bottom-right corner of your site, branded with your chatbot's name and welcome message.
            </p>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default ChatbotDetail;