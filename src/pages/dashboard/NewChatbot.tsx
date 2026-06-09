import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Loader2,
  Globe,
  CheckCircle2,
  Download,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Headphones,
  ShoppingCart,
  CalendarCheck,
  HelpCircle,
  UserCog,
  Building2,
  FileText,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCrawler } from "@/hooks/useCrawler";
import { useProfile } from "@/hooks/useProfile";

type RoleId =
  | "sales"
  | "support"
  | "lead_qualification"
  | "booking"
  | "faq"
  | "custom";

type Role = {
  id: RoleId;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  prompt: string;
  persona: string;
};

const ROLES: Role[] = [
  {
    id: "sales",
    title: "Sales Agent",
    desc: "Pitch products, handle objections, and convert visitors.",
    icon: ShoppingCart,
    persona: "sales",
    prompt:
      "You are a friendly Sales Agent. Highlight benefits, handle objections politely, and guide users towards a purchase or demo.",
  },
  {
    id: "support",
    title: "Customer Support",
    desc: "Answer product questions and troubleshoot issues 24/7.",
    icon: Headphones,
    persona: "support",
    prompt:
      "You are a helpful Customer Support Agent. Solve problems clearly, ask clarifying questions, and escalate when needed.",
  },
  {
    id: "lead_qualification",
    title: "Lead Qualification",
    desc: "Ask the right questions and qualify visitors before handoff.",
    icon: UserCog,
    persona: "lead_qualification",
    prompt:
      "You are a Lead Qualification Agent. Ask qualifying questions (budget, timeline, need) and capture contact info.",
  },
  {
    id: "booking",
    title: "Appointment Booking",
    desc: "Help visitors book a meeting or call with your team.",
    icon: CalendarCheck,
    persona: "booking",
    prompt:
      "You are a Booking Agent. Confirm intent, collect contact info, and propose available times for an appointment.",
  },
  {
    id: "faq",
    title: "FAQ / Knowledge",
    desc: "Answer common questions from your website content.",
    icon: HelpCircle,
    persona: "faq",
    prompt:
      "You are an FAQ Agent. Answer accurately using only the provided knowledge. Say 'I don't know' if unsure.",
  },
  {
    id: "custom",
    title: "Custom Role",
    desc: "Describe your own agent role in your own words.",
    icon: Sparkles,
    persona: "custom",
    prompt: "",
  },
];

const STEPS = ["Name", "Role", "Business", "Knowledge", "Review"] as const;

const NewChatbot = () => {
  const { user } = useAuth();
  const { profile, chatbotLimit } = useProfile();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);

  // Step 1
  const [name, setName] = useState("");
  // Step 2
  const [roleId, setRoleId] = useState<RoleId | null>(null);
  const [customRole, setCustomRole] = useState("");
  // Step 3
  const [businessName, setBusinessName] = useState(profile?.business_name ?? "");
  const [welcome, setWelcome] = useState("Hi! How can I help you today?");
  // Step 4
  const [siteUrl, setSiteUrl] = useState("");
  const { progress, crawl, reset } = useCrawler();
  const crawling = progress.status === "running";
  const [manualText, setManualText] = useState("");
  const [parsingFile, setParsingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [trainMode, setTrainMode] = useState<"website" | "manual">("website");
  const knowledge = trainMode === "website" ? progress.text : manualText.trim();

  const percent = useMemo(() => {
    if (progress.totalPlanned === 0) return 0;
    const done = Math.min(progress.pagesCrawled.length, progress.totalPlanned);
    return Math.round((done / progress.totalPlanned) * 100);
  }, [progress.pagesCrawled.length, progress.totalPlanned]);

  const handleManualFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const allowed = ["pdf", "docx", "txt", "md"];
    if (!allowed.includes(ext)) {
      toast.error(`Unsupported file. Allowed: ${allowed.join(", ")}`);
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("File too large (max 20 MB).");
      return;
    }
    setParsingFile(true);
    try {
      let text = "";
      const buf = new Uint8Array(await file.arrayBuffer());
      if (ext === "pdf") {
        const { extractText, getDocumentProxy } = await import("unpdf");
        const pdf = await getDocumentProxy(buf);
        const res = await extractText(pdf, { mergePages: true });
        text = Array.isArray(res.text) ? res.text.join("\n") : String(res.text || "");
      } else if (ext === "docx") {
        const mammoth = (await import("mammoth")).default ?? (await import("mammoth"));
        const result = await (mammoth as any).extractRawText({ arrayBuffer: buf.buffer });
        text = String(result?.value || "");
      } else {
        text = new TextDecoder("utf-8").decode(buf);
      }
      text = text.replace(/\u0000/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
      if (!text) {
        toast.error("No readable text found in file.");
        return;
      }
      setManualText((prev) => {
        const header = `\n\n--- ${file.name} ---\n`;
        return prev ? `${prev}${header}${text}` : `${header.trim()}\n${text}`;
      });
      toast.success(`Imported ${text.length.toLocaleString()} characters from ${file.name}`);
    } catch (e) {
      toast.error("Failed to read file", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setParsingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const role = ROLES.find((r) => r.id === roleId) ?? null;

  const handleCrawl = async () => {
    if (!siteUrl.trim()) {
      toast.error("Please enter a website URL");
      return;
    }
    reset();
    const result = await crawl(siteUrl.trim());
    if (result.status === "error") {
      toast.error(result.error ?? "Failed to crawl site");
      return;
    }
    if (!result.text) {
      toast.error("No content extracted from the site.");
      return;
    }
    toast.success(`Training complete! ${result.pagesCrawled.length} page(s) crawled.`);
  };

  const canNext = () => {
    if (step === 0) return name.trim().length >= 2;
    if (step === 1) return !!roleId && (roleId !== "custom" || customRole.trim().length >= 5);
    if (step === 2) return businessName.trim().length >= 1 && welcome.trim().length >= 1;
    if (step === 3) return knowledge.length > 20;
    return true;
  };

  const handleCreate = async () => {
    if (!user || !role) return;
    const { count } = await supabase
      .from("chatbots")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    if ((count ?? 0) >= chatbotLimit) {
      toast.error(
        `Your plan allows ${chatbotLimit} agent${chatbotLimit === 1 ? "" : "s"}. Upgrade to add more.`,
        { action: { label: "Upgrade", onClick: () => navigate("/dashboard/billing") } }
      );
      return;
    }
    const systemPrompt =
      role.id === "custom"
        ? `You are a custom agent. Role: ${customRole.trim()}`
        : role.prompt;

    setLoading(true);
    const { data, error } = await supabase
      .from("chatbots")
      .insert({
        user_id: user.id,
        name: name.trim(),
        welcome_message: welcome.trim(),
        faq_data: knowledge,
        source_url: trainMode === "website" ? (progress.sourceUrl ?? siteUrl.trim()) : null,
        last_crawled_at: trainMode === "website" ? new Date().toISOString() : null,
        crawl_status: "ready",
        persona: role.persona,
        system_prompt: systemPrompt,
      })
      .select("id")
      .single();
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Agent created!");
    navigate(`/dashboard/chatbot/${data.id}`);
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        <div className="mb-6">
          <h1 className="font-display text-3xl font-bold">Create your Agent</h1>
          <p className="mt-1 text-muted-foreground">
            We'll set things up step-by-step. It only takes a minute.
          </p>
        </div>

        <div className="flex flex-col gap-6 md:grid md:grid-cols-[220px_1fr]">
          {/* Vertical Stepper */}
          <aside className="md:sticky md:top-6 md:self-start">
            <ol className="flex md:flex-col gap-1 overflow-x-auto rounded-xl border border-border bg-card p-2">
              {STEPS.map((label, i) => {
                const done = i < step;
                const active = i === step;
                const clickable = i <= step;
                return (
                  <li key={label} className="flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => clickable && setStep(i)}
                      disabled={!clickable}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                        active
                          ? "bg-primary text-primary-foreground"
                          : done
                            ? "text-foreground hover:bg-muted"
                            : "text-muted-foreground"
                      } ${clickable ? "cursor-pointer" : "cursor-not-allowed"}`}
                    >
                      <span
                        className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          active
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : done
                              ? "bg-primary/15 text-primary"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}
                      </span>
                      <span className="font-medium">{label}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </aside>

          <div className="min-w-0 rounded-xl border border-border bg-card p-6 md:p-8">
          {/* STEP 0: Name */}
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold">What should we call your Agent?</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Give it a clear name so you can identify it later.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Agent name</Label>
                <Input
                  id="name"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Acme Sales Agent"
                />
              </div>
            </div>
          )}

          {/* STEP 1: Role */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold">What role will this Agent play?</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pick the closest match — you can customize later.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {ROLES.map((r) => {
                  const Icon = r.icon;
                  const selected = roleId === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRoleId(r.id)}
                      className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-all ${
                        selected
                          ? "border-primary bg-primary/5 ring-2 ring-primary/40"
                          : "border-border hover:border-primary/40 hover:bg-muted/40"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md ${
                          selected ? "bg-primary text-primary-foreground" : "bg-muted"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-sm">{r.title}</div>
                        <div className="mt-0.5 text-xs text-muted-foreground">{r.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
              {roleId === "custom" && (
                <div className="space-y-2">
                  <Label htmlFor="customRole">Describe the role</Label>
                  <Textarea
                    id="customRole"
                    rows={3}
                    value={customRole}
                    onChange={(e) => setCustomRole(e.target.value)}
                    placeholder="e.g. A solar consultant for homeowners in California who helps estimate savings and book site visits."
                  />
                </div>
              )}
            </div>
          )}

          {/* STEP 2: Business */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold">Tell us about your business</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  This helps your Agent introduce itself naturally.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="biz">
                  <span className="inline-flex items-center gap-2">
                    <Building2 className="h-4 w-4" /> Business name
                  </span>
                </Label>
                <Input
                  id="biz"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Acme Inc."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="welcome">First message visitors will see</Label>
                <Textarea
                  id="welcome"
                  rows={2}
                  value={welcome}
                  onChange={(e) => setWelcome(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* STEP 3: Knowledge */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold">Train your Agent</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Crawl your website automatically, or paste your own knowledge text manually.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
                <button
                  type="button"
                  onClick={() => setTrainMode("website")}
                  className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                    trainMode === "website" ? "bg-background shadow text-foreground" : "text-muted-foreground"
                  }`}
                >
                  <Globe className="mr-2 inline h-4 w-4" /> Crawl website
                </button>
                <button
                  type="button"
                  onClick={() => setTrainMode("manual")}
                  className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                    trainMode === "manual" ? "bg-background shadow text-foreground" : "text-muted-foreground"
                  }`}
                >
                  <FileText className="mr-2 inline h-4 w-4" /> Manual text
                </button>
              </div>
              {trainMode === "manual" ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <Label htmlFor="manual-text">Paste FAQs, product info, scripts…</Label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx,.txt,.md"
                      className="hidden"
                      onChange={(e) => handleManualFile(e.target.files)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={parsingFile}
                    >
                      {parsingFile ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Reading…</>
                      ) : (
                        <><Upload className="mr-2 h-4 w-4" /> Upload file (PDF, DOCX, TXT)</>
                      )}
                    </Button>
                  </div>
                  <Textarea
                    id="manual-text"
                    rows={10}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder={"e.g.\nQ: Do you offer free quotes?\nA: Yes, we provide free site evaluations within 48 hours.\n\nOur services: …"}
                  />
                  <p className="text-xs text-muted-foreground">
                    {manualText.trim().length.toLocaleString()} characters · minimum 20 to continue. You can paste text and/or upload files.
                  </p>
                </div>
              ) : (
              <div className="space-y-3">
                <Label htmlFor="site">
                  <span className="inline-flex items-center gap-2">
                    <Globe className="h-4 w-4" /> Website URL
                  </span>
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="site"
                    type="url"
                    placeholder="https://yourcompany.com"
                    value={siteUrl}
                    onChange={(e) => setSiteUrl(e.target.value)}
                    disabled={crawling}
                  />
                  <Button type="button" onClick={handleCrawl} disabled={crawling || !siteUrl.trim()}>
                    {crawling ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Learning…</>
                    ) : (
                      <><Download className="mr-2 h-4 w-4" /> Train AI</>
                    )}
                  </Button>
                </div>
                {crawling && (
                  <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 font-medium">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {progress.totalPlanned > 0
                          ? `Crawling page ${progress.pagesCrawled.length} of ${progress.totalPlanned}…`
                          : "Discovering pages…"}
                      </span>
                      <span className="text-muted-foreground">{percent}%</span>
                    </div>
                    <Progress value={percent} className="h-1.5" />
                    {progress.currentUrl && (
                      <div className="truncate font-mono text-muted-foreground" title={progress.currentUrl}>
                        {progress.currentUrl}
                      </div>
                    )}
                  </div>
                )}
                {progress.status === "done" && (
                  <div className="flex items-start gap-2 rounded-md border border-primary/40 bg-primary/5 p-3 text-xs">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                    <div>
                      Trained on <span className="font-semibold">{progress.pagesCrawled.length}</span> page
                      {progress.pagesCrawled.length === 1 ? "" : "s"} ·{" "}
                      <span className="font-semibold">{progress.words.toLocaleString()}</span> words.
                    </div>
                  </div>
                )}
                {progress.status === "error" && (
                  <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
                    <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    <span>{progress.error}</span>
                  </div>
                )}
              </div>
              )}
            </div>
          )}

          {/* STEP 4: Review */}
          {step === 4 && role && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold">Review & launch</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Quickly check the details before we create your Agent.
                </p>
              </div>
              <div className="grid gap-3 text-sm">
                <Row label="Agent name" value={name} />
                <Row label="Role" value={role.id === "custom" ? `Custom — ${customRole}` : role.title} />
                <Row label="Business" value={businessName} />
                <Row label="Welcome message" value={welcome} />
                <Row
                  label="Knowledge"
                  value={`${progress.pagesCrawled.length} page(s) · ${progress.words.toLocaleString()} words`}
                />
              </div>
            </div>
          )}

          {/* Footer nav */}
          <div className="mt-8 flex items-center justify-between border-t border-border pt-5">
            <Button
              variant="ghost"
              onClick={() => (step === 0 ? navigate("/dashboard") : setStep(step - 1))}
              disabled={loading}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              {step === 0 ? "Cancel" : "Back"}
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={() => setStep(step + 1)} disabled={!canNext()}>
                Continue <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={handleCreate} disabled={loading || !canNext()}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Agent
              </Button>
            )}
          </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-muted/30 p-3 sm:flex-row sm:items-center sm:gap-4">
    <div className="w-40 flex-shrink-0 text-xs uppercase tracking-wide text-muted-foreground">
      {label}
    </div>
    <div className="text-sm break-words">{value || <span className="text-muted-foreground">—</span>}</div>
  </div>
);

export default NewChatbot;
