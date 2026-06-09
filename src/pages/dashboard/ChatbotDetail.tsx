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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
import { AlertTriangle, CheckCircle2, Copy, Download, Globe, Loader2, MessageSquare, RefreshCw, Trash2, Users } from "lucide-react";
import { CalendarClock, FileText, ListChecks, Lock, Plus, Star, X } from "lucide-react";
import { Settings as SettingsIcon, MessageCircle, Palette, BookOpen, BarChart3, Code2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ChatTester } from "@/components/dashboard/ChatTester";
import { useProfile } from "@/hooks/useProfile";
import { AppearanceEditor } from "@/components/dashboard/appearance/AppearanceEditor";
import { LeadFieldsEditor } from "@/components/dashboard/LeadFieldsEditor";
import { useCrawler } from "@/hooks/useCrawler";
import { canBookAppointments, canQualifyLeads, canViewAdvancedAnalytics } from "@/lib/plans";
import { KnowledgeSources } from "@/components/dashboard/KnowledgeSources";
import { QaPairsEditor, QaPair, normalizeQaPairs } from "@/components/dashboard/QaPairsEditor";
import { PersonaEditor } from "@/components/dashboard/PersonaEditor";
import { Conversations } from "@/components/dashboard/Conversations";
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
  allowed_domains: string[];
  qualification_questions: string[];
  booking_enabled: boolean;
  qa_pairs: QaPair[];
  system_prompt: string;
  persona: string;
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
  qualification_answers: Record<string, string> | null;
  score: number;
};

type Appointment = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  requested_at: string;
  notes: string | null;
  status: string;
  created_at: string;
};

type Message = { created_at: string };

const csvEscape = (v: string) => `"${v.replace(/"/g, '""')}"`;

const ChatbotDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useProfile();
  const qualificationAllowed = canQualifyLeads(profile?.plan);
  const bookingAllowed = canBookAppointments(profile?.plan);
  const [bot, setBot] = useState<Bot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [siteUrl, setSiteUrl] = useState("");
  const [manualText, setManualText] = useState("");
  const [savingManual, setSavingManual] = useState(false);
  const { progress: crawlProgress, crawl: runCrawl, reset: resetCrawl } = useCrawler();
  const crawling = crawlProgress.status === "running";
  const crawlPercent = useMemo(() => {
    if (crawlProgress.totalPlanned === 0) return 0;
    const done = Math.min(crawlProgress.pagesCrawled.length, crawlProgress.totalPlanned);
    return Math.round((done / crawlProgress.totalPlanned) * 100);
  }, [crawlProgress.pagesCrawled.length, crawlProgress.totalPlanned]);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data, error } = await supabase.from("chatbots").select("*").eq("id", id).maybeSingle();
      if (error || !data) {
        toast.error("Agent not found");
        navigate("/dashboard");
        return;
      }
      const raw = data as any;
      const normalized: Bot = {
        ...raw,
        appearance: normalizeAppearance(raw.appearance),
        lead_fields: normalizeLeadFields(raw.lead_fields),
        allowed_domains: Array.isArray(raw.allowed_domains) ? raw.allowed_domains : [],
        qualification_questions: Array.isArray(raw.qualification_questions)
          ? raw.qualification_questions.filter((q: unknown) => typeof q === "string")
          : [],
        booking_enabled: !!raw.booking_enabled,
        qa_pairs: normalizeQaPairs(raw.qa_pairs),
        system_prompt: typeof raw.system_prompt === "string" ? raw.system_prompt : "",
        persona: typeof raw.persona === "string" && raw.persona.length > 0 ? raw.persona : "residential_solar",
      };
      setBot(normalized);
      setSiteUrl(normalized.source_url ?? "");
      setManualText(normalized.faq_data ?? "");
      const since = new Date();
      since.setDate(since.getDate() - 30);
      const [{ data: leadData }, { data: msgData }, { data: apptData }] = await Promise.all([
        supabase
          .from("leads")
          .select("id,name,email,phone,extras,created_at,unanswered_question,needs_followup,status,qualification_answers,score")
          .eq("chatbot_id", id)
          .order("created_at", { ascending: false }),
        supabase
          .from("messages")
          .select("created_at")
          .eq("chatbot_id", id)
          .gte("created_at", since.toISOString()),
        supabase
          .from("appointments")
          .select("id,name,email,phone,requested_at,notes,status,created_at")
          .eq("chatbot_id", id)
          .order("requested_at", { ascending: false }),
      ]);
      setLeads((leadData as Lead[]) ?? []);
      setMessages((msgData as Message[]) ?? []);
      setAppointments((apptData as Appointment[]) ?? []);
      setLoading(false);
    })();
  }, [id, navigate]);

  const save = async () => {
    if (!bot) return;
    setSaving(true);
    // Normalize allowed_domains: lowercase, strip protocol/www, dedupe, drop empties.
    const cleanDomains = Array.from(
      new Set(
        (bot.allowed_domains || [])
          .map((d) =>
            String(d || "")
              .trim()
              .toLowerCase()
              .replace(/^https?:\/\//, "")
              .replace(/^www\./, "")
              .replace(/\/.*$/, ""),
          )
          .filter((d) => d.length > 0 && d.length <= 253 && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)),
      ),
    );
    const { error } = await supabase
      .from("chatbots")
      .update({
        name: bot.name,
        welcome_message: bot.welcome_message,
        is_active: bot.is_active,
        appearance: bot.appearance as any,
        lead_fields: bot.lead_fields as any,
        allowed_domains: cleanDomains,
        qualification_questions: (bot.qualification_questions ?? [])
          .map((q) => q.trim())
          .filter((q) => q.length > 0)
          .slice(0, 10) as any,
        booking_enabled: bot.booking_enabled,
        qa_pairs: (bot.qa_pairs ?? [])
          .map((p) => ({ question: (p.question || "").trim(), answer: (p.answer || "").trim() }))
          .filter((p) => p.question.length > 0 && p.answer.length > 0)
          .slice(0, 50) as any,
        system_prompt: (bot.system_prompt || "").slice(0, 2000),
        persona: bot.persona || "residential_solar",
      })
      .eq("id", bot.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else {
      setBot({ ...bot, allowed_domains: cleanDomains });
      toast.success("Saved");
    }
  };

  const retrain = async () => {
    if (!bot) return;
    const url = siteUrl.trim();
    if (!url) {
      toast.error("Please enter a website URL first.");
      return;
    }
    resetCrawl();
    const result = await runCrawl(url);
    if (result.status === "error") {
      toast.error(result.error ?? "Failed to crawl site");
      return;
    }
    if (!result.text) {
      toast.error("No content extracted from the site.");
      return;
    }
    const now = new Date().toISOString();
    const sourceUrl = result.sourceUrl ?? url;
    const { error: upErr } = await supabase
      .from("chatbots")
      .update({
        faq_data: result.text,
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
      faq_data: result.text,
      source_url: sourceUrl,
      last_crawled_at: now,
      crawl_status: "ready",
    });
    toast.success(`Re-trained on ${result.pagesCrawled.length} page${result.pagesCrawled.length === 1 ? "" : "s"} (${result.length.toLocaleString()} characters).`);
  };

  const saveManualTraining = async () => {
    if (!bot) return;
    const text = manualText.trim();
    if (text.length < 20) {
      toast.error("Please enter at least 20 characters of training content.");
      return;
    }
    setSavingManual(true);
    const { error } = await supabase
      .from("chatbots")
      .update({ faq_data: text, crawl_status: "ready" })
      .eq("id", bot.id);
    setSavingManual(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setBot({ ...bot, faq_data: text, crawl_status: "ready" });
    toast.success("Manual training saved.");
  };

  // Fields enabled by the Agent owner — used to drive both the leads table columns
  // and the CSV export, so users only see what they actually collect.
  const enabledFields = useMemo(
    () => (bot?.lead_fields ?? []).filter((f) => f.enabled),
    [bot?.lead_fields],
  );

  const fieldValue = (l: Lead, key: string): string => {
    if (key === "name") return l.name ?? "";
    if (key === "email") return l.email ?? "";
    if (key === "phone") return l.phone ?? "";
    return (l.extras && (l.extras as Record<string, string>)[key]) ?? "";
  };

  const exportLeadsCsv = () => {
    if (leads.length === 0) {
      toast.error("No leads to export");
      return;
    }
    const cols = enabledFields.map((f) => ({
      key: f.key === "custom" ? f.custom_id || f.label : f.key,
      label: f.label,
    }));
    const header = [...cols.map((c) => c.label), "Status", "Date"];
    const rows = leads.map((l) => [
      ...cols.map((c) => fieldValue(l, c.key)),
      l.needs_followup ? "Needs follow up" : "New",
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

  const advancedAnalytics = useMemo(() => {
    const map = new Map<string, { date: string; leads: number; appts: number }>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const k = d.toISOString().slice(0, 10);
      map.set(k, { date: k.slice(5), leads: 0, appts: 0 });
    }
    leads.forEach((l) => {
      const k = l.created_at.slice(0, 10);
      const row = map.get(k);
      if (row) row.leads += 1;
    });
    appointments.forEach((a) => {
      const k = a.created_at.slice(0, 10);
      const row = map.get(k);
      if (row) row.appts += 1;
    });
    const qualified = leads.filter((l) => l.score >= 70).length;
    const avgScore = leads.length
      ? Math.round(leads.reduce((s, l) => s + (l.score ?? 0), 0) / leads.length)
      : 0;
    const conversionRate = leads.length
      ? Math.round((appointments.length / leads.length) * 100)
      : 0;
    return {
      series: Array.from(map.values()),
      qualified,
      avgScore,
      conversionRate,
    };
  }, [leads, appointments]);

  const updateAppearance = (patch: Partial<Appearance>) => {
    if (!bot) return;
    setBot({ ...bot, appearance: { ...bot.appearance, ...patch } });
  };

  const remove = async () => {
    if (!bot) return;
    const { error } = await supabase.from("chatbots").delete().eq("id", bot.id);
    if (error) return toast.error(error.message);
    toast.success("Agent deleted");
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
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Permanently delete this Agent?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete <strong>{bot.name}</strong> along with all its
                    leads, messages, conversations, appointments, knowledge sources and embed
                    code. This action <strong>cannot be undone</strong>.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={remove}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Yes, delete permanently
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        <Tabs defaultValue="settings" orientation="vertical" className="flex flex-col gap-6 md:grid md:grid-cols-[220px_1fr]">
          <TabsList className="flex h-auto w-full flex-row flex-wrap justify-start gap-1 rounded-xl border border-border bg-card p-2 md:sticky md:top-20 md:flex-col md:flex-nowrap md:self-start">
            {[
              { value: "settings", label: "Settings", Icon: SettingsIcon },
              { value: "test", label: "Test chat", Icon: MessageCircle },
              { value: "appearance", label: "Appearance", Icon: Palette },
              { value: "knowledge", label: "Knowledge", Icon: BookOpen },
              { value: "leads", label: "Leads", Icon: Users },
              { value: "conversations", label: "Conversations", Icon: MessageSquare },
              { value: "appointments", label: "Appointments", Icon: CalendarClock },
              { value: "analytics", label: "Analytics", Icon: BarChart3 },
              { value: "embed", label: "Embed code", Icon: Code2 },
            ].map(({ value, label, Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="w-auto justify-start gap-2 rounded-lg px-3 py-2 text-sm font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm md:w-full"
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="min-w-0">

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
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Crawling…</>
                  ) : (
                    <><RefreshCw className="mr-2 h-4 w-4" /> Re-crawl Website</>
                  )}
                </Button>
              </div>
              {crawling && (
                <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 font-medium">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {crawlProgress.totalPlanned > 0
                        ? `Crawling page ${crawlProgress.pagesCrawled.length} of ${crawlProgress.totalPlanned}…`
                        : "Discovering pages…"}
                    </span>
                    <span className="text-muted-foreground">{crawlPercent}%</span>
                  </div>
                  <Progress value={crawlPercent} className="h-1.5" />
                  {crawlProgress.currentUrl && (
                    <div className="truncate font-mono text-muted-foreground" title={crawlProgress.currentUrl}>
                      {crawlProgress.currentUrl}
                    </div>
                  )}
                  <div className="text-muted-foreground">
                    {crawlProgress.words.toLocaleString()} words extracted
                    {crawlProgress.failedPages.length > 0 && <> · {crawlProgress.failedPages.length} failed</>}
                  </div>
                </div>
              )}
              {!crawling && crawlProgress.status === "done" && (
                <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                    <div>
                      Re-trained on <span className="font-semibold">{crawlProgress.pagesCrawled.length}</span> page
                      {crawlProgress.pagesCrawled.length === 1 ? "" : "s"} ·{" "}
                      <span className="font-semibold">{crawlProgress.words.toLocaleString()}</span> words.
                    </div>
                  </div>
                  {crawlProgress.failedPages.length > 0 && (
                    <details className="text-muted-foreground">
                      <summary className="cursor-pointer inline-flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        {crawlProgress.failedPages.length} page{crawlProgress.failedPages.length === 1 ? "" : "s"} skipped
                      </summary>
                      <ul className="ml-4 mt-1 max-h-32 list-disc space-y-0.5 overflow-auto">
                        {crawlProgress.failedPages.map((p) => (
                          <li key={p.url} className="font-mono break-all">
                            {p.url} <span className="not-italic text-muted-foreground">— {p.reason}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}
              {!crawling && crawlProgress.status === "error" && (
                <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
                  <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <span>{crawlProgress.error}</span>
                </div>
              )}
              {!crawling && crawlProgress.status !== "done" && bot.crawl_status === "ready" && bot.faq_data ? (
                <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                  <div>
                    AI is trained on <span className="font-semibold">{bot.faq_data.length.toLocaleString()}</span> characters
                    {bot.source_url ? <> from <span className="font-mono">{bot.source_url}</span></> : null}.
                    {bot.last_crawled_at && (
                      <> Last crawled {new Date(bot.last_crawled_at).toLocaleString()}.</>
                    )}
                  </div>
                </div>
              ) : null}
              {!crawling && crawlProgress.status === "idle" && !(bot.crawl_status === "ready" && bot.faq_data) && (
                <p className="text-xs text-muted-foreground">
                  Enter your website URL and click <strong>Re-crawl Website</strong> to update what the Agent knows.
                </p>
              )}
            </div>
            <div className="space-y-3 border-t border-border pt-6">
              <div>
                <Label className="text-base inline-flex items-center gap-2">
                  <FileText className="h-4 w-4" /> Manual training content
                </Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  Paste FAQs, product info, or scripts directly. This is combined with website content to train your Agent.
                </p>
              </div>
              <Textarea
                rows={8}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder={"e.g.\nQ: Do you offer free quotes?\nA: Yes — within 48 hours.\n\nServices: …"}
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {manualText.trim().length.toLocaleString()} characters
                </span>
                <Button type="button" size="sm" onClick={saveManualTraining} disabled={savingManual}>
                  {savingManual && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save manual training
                </Button>
              </div>
            </div>
            <div className="border-t border-border pt-6">
              <LeadFieldsEditor
                fields={bot.lead_fields}
                onChange={(next) => setBot({ ...bot, lead_fields: next })}
              />
            </div>
            <div className="space-y-3 border-t border-border pt-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Label className="text-base inline-flex items-center gap-2">
                    <ListChecks className="h-4 w-4" /> Lead qualification questions
                  </Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Custom questions the Agent asks every visitor before answering. Use these to score lead quality
                    (e.g. "What's your monthly electricity bill?", "Do you own your home?").
                  </p>
                </div>
                {!qualificationAllowed && (
                  <Badge variant="outline" className="gap-1">
                    <Lock className="h-3 w-3" /> Growth+
                  </Badge>
                )}
              </div>
              <div className={qualificationAllowed ? "space-y-2" : "space-y-2 opacity-60 pointer-events-none"}>
                {(bot.qualification_questions ?? []).map((q, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      value={q}
                      placeholder="e.g. What's your monthly electricity bill?"
                      onChange={(e) => {
                        const next = [...bot.qualification_questions];
                        next[i] = e.target.value;
                        setBot({ ...bot, qualification_questions: next });
                      }}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        setBot({
                          ...bot,
                          qualification_questions: bot.qualification_questions.filter((_, j) => j !== i),
                        })
                      }
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                {(bot.qualification_questions?.length ?? 0) < 10 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setBot({
                        ...bot,
                        qualification_questions: [...(bot.qualification_questions ?? []), ""],
                      })
                    }
                  >
                    <Plus className="mr-2 h-4 w-4" /> Add question
                  </Button>
                )}
              </div>
              {!qualificationAllowed && (
                <p className="text-xs text-muted-foreground">
                  <Link to="/dashboard/billing" className="text-primary hover:underline">
                    Upgrade to Growth
                  </Link>{" "}
                  to enable lead qualification scoring.
                </p>
              )}
            </div>
            <div className="space-y-3 border-t border-border pt-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Label className="text-base inline-flex items-center gap-2">
                    <CalendarClock className="h-4 w-4" /> Appointment booking
                  </Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Let visitors book a free consultation directly from the chat widget.
                  </p>
                </div>
                {!bookingAllowed ? (
                  <Badge variant="outline" className="gap-1">
                    <Lock className="h-3 w-3" /> Pro
                  </Badge>
                ) : (
                  <Switch
                    checked={bot.booking_enabled}
                    onCheckedChange={(v) => setBot({ ...bot, booking_enabled: v })}
                  />
                )}
              </div>
              {!bookingAllowed && (
                <p className="text-xs text-muted-foreground">
                  <Link to="/dashboard/billing" className="text-primary hover:underline">
                    Upgrade to Pro
                  </Link>{" "}
                  to let visitors book appointments through your Agent.
                </p>
              )}
            </div>
            <div className="space-y-3 border-t border-border pt-6">
              <div>
                <Label className="text-base">Allowed domains</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  Restrict where this Agent can be embedded. One domain per line (e.g. <code>example.com</code>).
                  Subdomains are matched automatically. Leave empty to allow embedding on any site.
                </p>
              </div>
              <textarea
                className="w-full min-h-[100px] rounded-md border border-border bg-background px-3 py-2 text-sm font-mono"
                placeholder={"example.com\nshop.example.com"}
                value={(bot.allowed_domains || []).join("\n")}
                onChange={(e) =>
                  setBot({
                    ...bot,
                    allowed_domains: e.target.value
                      .split(/[\n,]+/)
                      .map((d) => d.trim())
                      .filter(Boolean),
                  })
                }
              />
              {(bot.allowed_domains?.length ?? 0) === 0 ? (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  ⚠️ No domain restrictions — anyone with your embed code can use this Agent on any website.
                </p>
              ) : (
                <p className="text-xs text-emerald-600 dark:text-emerald-400">
                  ✓ Embed will only work on {bot.allowed_domains.length} authorized domain
                  {bot.allowed_domains.length === 1 ? "" : "s"}.
                </p>
              )}
            </div>
            <div className="border-t border-border pt-6">
              <PersonaEditor
                persona={bot.persona}
                systemPrompt={bot.system_prompt}
                onPersonaChange={(v) => setBot({ ...bot, persona: v })}
                onPromptChange={(v) => setBot({ ...bot, system_prompt: v })}
              />
            </div>
            <div className="border-t border-border pt-6">
              <QaPairsEditor
                value={bot.qa_pairs}
                onChange={(next) => setBot({ ...bot, qa_pairs: next })}
              />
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
              Try your Agent in real time. Each message counts toward your monthly quota.
            </p>
            <ChatTester
              chatbotId={bot.id}
              welcome={bot.welcome_message}
              businessName={profile?.business_name ?? bot.name}
              leadFields={bot.lead_fields}
              appearance={bot.appearance}
              isPro={isProPlan(profile?.plan)}
            />
          </TabsContent>

          <TabsContent value="appearance" className="mt-6 space-y-6">
            <AppearanceEditor
              appearance={bot.appearance}
              onChange={updateAppearance}
              isPro={isProPlan(profile?.plan)}
              userId={bot.user_id}
              chatbotId={bot.id}
              botName={bot.name}
              welcome={bot.welcome_message}
            />
            <div className="flex justify-end">
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save appearance
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="knowledge" className="mt-6 space-y-4">
            <KnowledgeSources
              chatbotId={bot.id}
              userId={bot.user_id}
              plan={profile?.plan}
            />
          </TabsContent>

          <TabsContent value="leads" className="mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold">Leads for this Agent</h3>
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
                      {enabledFields.map((f) => (
                        <TableHead key={`${f.key}-${f.custom_id ?? ""}`}>{f.label}</TableHead>
                      ))}
                      <TableHead>Score</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leads.map((l) => (
                      <TableRow key={l.id}>
                        {enabledFields.map((f, i) => {
                          const colKey =
                            f.key === "custom" ? f.custom_id || f.label : f.key;
                          const v = fieldValue(l, colKey);
                          if (i === 0) {
                            return (
                              <TableCell key={colKey} className="font-medium">
                                <div>{v || "—"}</div>
                                {l.unanswered_question && (
                                  <div className="mt-1 text-xs text-muted-foreground">
                                    Asked: "{l.unanswered_question}"
                                  </div>
                                )}
                              </TableCell>
                            );
                          }
                          if (f.key === "email" && v) {
                            return (
                              <TableCell key={colKey}>
                                <a href={`mailto:${v}`} className="text-primary hover:underline">
                                  {v}
                                </a>
                              </TableCell>
                            );
                          }
                          return (
                            <TableCell key={colKey} className="text-muted-foreground">
                              {v || "—"}
                            </TableCell>
                          );
                        })}
                        <TableCell>
                          {l.score > 0 ? (
                            <Badge
                              variant={l.score >= 70 ? "default" : l.score >= 40 ? "secondary" : "outline"}
                              className="gap-1"
                            >
                              <Star className="h-3 w-3" /> {l.score}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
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
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          <TabsContent value="conversations" className="mt-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-semibold">Conversations</h3>
              <p className="text-sm text-muted-foreground">
                See every chat your Agent has had. Add private notes, review feedback from visitors.
              </p>
            </div>
            <Conversations chatbotId={bot.id} />
          </TabsContent>

          <TabsContent value="appointments" className="mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold inline-flex items-center gap-2">
                  <CalendarClock className="h-5 w-5" /> Appointments
                </h3>
                <p className="text-sm text-muted-foreground">
                  {appointments.length} total · booked through your Agent
                </p>
              </div>
              {!bookingAllowed && (
                <Badge variant="outline" className="gap-1">
                  <Lock className="h-3 w-3" /> Pro plan
                </Badge>
              )}
            </div>
            {!bookingAllowed ? (
              <div className="rounded-xl border border-dashed border-border p-12 text-center">
                <CalendarClock className="mx-auto h-10 w-10 text-muted-foreground" />
                <h3 className="mt-4 font-display text-lg font-semibold">Appointment booking is a Pro feature</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Let visitors book free consultations directly from the chat widget.
                </p>
                <Button asChild className="mt-4">
                  <Link to="/dashboard/billing">Upgrade to Pro</Link>
                </Button>
              </div>
            ) : appointments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-12 text-center">
                <CalendarClock className="mx-auto h-10 w-10 text-muted-foreground" />
                <h3 className="mt-4 font-display text-lg font-semibold">No appointments yet</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {bot.booking_enabled
                    ? "When visitors book through your Agent, they'll show up here."
                    : "Enable appointment booking in Settings to start receiving bookings."}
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
                      <TableHead>Requested for</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Booked</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {appointments.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-medium">
                          <div>{a.name}</div>
                          {a.notes && (
                            <div className="mt-1 text-xs text-muted-foreground">{a.notes}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <a href={`mailto:${a.email}`} className="text-primary hover:underline">
                            {a.email}
                          </a>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{a.phone ?? "—"}</TableCell>
                        <TableCell>{new Date(a.requested_at).toLocaleString()}</TableCell>
                        <TableCell>
                          <Select
                            value={a.status}
                            onValueChange={async (next) => {
                              const { error } = await supabase
                                .from("appointments")
                                .update({ status: next })
                                .eq("id", a.id);
                              if (error) return toast.error(error.message);
                              setAppointments((prev) =>
                                prev.map((x) => (x.id === a.id ? { ...x, status: next } : x)),
                              );
                            }}
                          >
                            <SelectTrigger className="h-8 w-[130px] text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="confirmed">Confirmed</SelectItem>
                              <SelectItem value="completed">Completed</SelectItem>
                              <SelectItem value="canceled">Canceled</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {new Date(a.created_at).toLocaleDateString()}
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

            <div className="rounded-xl border border-border bg-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold inline-flex items-center gap-2">
                  <Star className="h-4 w-4 text-primary" /> Advanced analytics
                </h3>
                {!canViewAdvancedAnalytics(profile?.plan) && (
                  <Badge variant="outline" className="gap-1">
                    <Lock className="h-3 w-3" /> Pro plan
                  </Badge>
                )}
              </div>
              {!canViewAdvancedAnalytics(profile?.plan) ? (
                <div className="rounded-lg border border-dashed border-border p-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    Unlock qualified-lead scoring, conversion rate, and the leads-vs-appointments timeline.
                  </p>
                  <Button asChild className="mt-4">
                    <Link to="/dashboard/billing">Upgrade to Pro</Link>
                  </Button>
                </div>
              ) : (
                <>
                  <div className="mb-4 grid gap-3 md:grid-cols-3">
                    <div className="rounded-lg border border-border bg-background p-3">
                      <p className="text-xs text-muted-foreground">Qualified leads (score ≥ 70)</p>
                      <p className="font-display text-lg font-semibold">{advancedAnalytics.qualified}</p>
                    </div>
                    <div className="rounded-lg border border-border bg-background p-3">
                      <p className="text-xs text-muted-foreground">Average lead score</p>
                      <p className="font-display text-lg font-semibold">{advancedAnalytics.avgScore}</p>
                    </div>
                    <div className="rounded-lg border border-border bg-background p-3">
                      <p className="text-xs text-muted-foreground">Lead → appointment</p>
                      <p className="font-display text-lg font-semibold">{advancedAnalytics.conversionRate}%</p>
                    </div>
                  </div>
                  <div className="h-[240px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={advancedAnalytics.series} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} interval={4} />
                        <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                        <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                        <Line type="monotone" dataKey="leads" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="appts" stroke="hsl(var(--accent-foreground))" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}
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
              The chat widget will appear in the bottom-right corner of your site, branded with your Agent's name and welcome message.
            </p>
          </TabsContent>
          </div>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default ChatbotDetail;