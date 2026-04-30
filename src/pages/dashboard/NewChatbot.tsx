import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Loader2, Globe, CheckCircle2, Download, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCrawler } from "@/hooks/useCrawler";
import { useProfile } from "@/hooks/useProfile";

const NewChatbot = () => {
  const { user } = useAuth();
  const { chatbotLimit } = useProfile();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [welcome, setWelcome] = useState("Hi! How can I help you today?");
  const [loading, setLoading] = useState(false);
  const [siteUrl, setSiteUrl] = useState("");
  const { progress, crawl, reset } = useCrawler();
  const crawling = progress.status === "running";
  const knowledge = progress.text;

  const percent = useMemo(() => {
    if (progress.totalPlanned === 0) return 0;
    const done = Math.min(progress.pagesCrawled.length, progress.totalPlanned);
    return Math.round((done / progress.totalPlanned) * 100);
  }, [progress.pagesCrawled.length, progress.totalPlanned]);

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
      toast.error("No content extracted from the site. The site may be empty, JS-rendered, or blocking crawlers.");
      return;
    }
    toast.success(`Training complete! ${result.pagesCrawled.length} page${result.pagesCrawled.length === 1 ? "" : "s"} crawled.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!knowledge.trim()) {
      toast.error("Please import a website first so the AI knows what to answer.");
      return;
    }
    // Enforce chatbot quota before insert.
    const { count } = await supabase
      .from("chatbots")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    if ((count ?? 0) >= chatbotLimit) {
      toast.error(
        `Your plan allows ${chatbotLimit} chatbot${chatbotLimit === 1 ? "" : "s"}. Upgrade to add more.`,
        { action: { label: "Upgrade", onClick: () => navigate("/dashboard/billing") } }
      );
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("chatbots")
      .insert({
        user_id: user.id,
        name,
        welcome_message: welcome,
        faq_data: knowledge,
        source_url: progress.sourceUrl ?? siteUrl.trim(),
        last_crawled_at: new Date().toISOString(),
        crawl_status: "ready",
      })
      .select("id")
      .single();
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Chatbot created!");
    navigate(`/dashboard/chatbot/${data.id}`);
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-bold">Create a chatbot</h1>
        <p className="mt-1 text-muted-foreground">Set the basics. You can update FAQs anytime.</p>
        <form onSubmit={handleSubmit} className="mt-8 space-y-6 rounded-xl border border-border bg-card p-6">
          <div className="space-y-2">
            <Label htmlFor="name">Chatbot name</Label>
            <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Support Bot" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="welcome">Welcome message</Label>
            <Input id="welcome" required value={welcome} onChange={(e) => setWelcome(e.target.value)} />
          </div>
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
            <p className="text-xs text-muted-foreground">
              We'll crawl up to 100 pages on your site (sitemap-aware). JavaScript-only sites or pages behind login may not work.
            </p>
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
                <div className="text-muted-foreground">
                  {progress.words.toLocaleString()} words extracted
                  {progress.failedPages.length > 0 && <> · {progress.failedPages.length} failed</>}
                </div>
              </div>
            )}
            {progress.status === "done" && (
              <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                  <div>
                    Training complete! AI learned from{" "}
                    <span className="font-semibold">{progress.pagesCrawled.length}</span> page
                    {progress.pagesCrawled.length === 1 ? "" : "s"} ·{" "}
                    <span className="font-semibold">{progress.words.toLocaleString()}</span> words ·{" "}
                    <span className="font-semibold">{progress.length.toLocaleString()}</span> characters on{" "}
                    <span className="font-mono">{progress.sourceUrl}</span>.
                  </div>
                </div>
                {progress.pagesCrawled.length > 1 && (
                  <details className="text-muted-foreground">
                    <summary className="cursor-pointer">View crawled pages ({progress.pagesCrawled.length})</summary>
                    <ul className="ml-4 mt-1 max-h-48 list-disc space-y-0.5 overflow-auto">
                      {progress.pagesCrawled.map((p) => (
                        <li key={p} className="font-mono break-all">{p}</li>
                      ))}
                    </ul>
                  </details>
                )}
                {progress.failedPages.length > 0 && (
                  <details className="text-muted-foreground">
                    <summary className="cursor-pointer inline-flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      {progress.failedPages.length} page{progress.failedPages.length === 1 ? "" : "s"} skipped
                    </summary>
                    <ul className="ml-4 mt-1 max-h-32 list-disc space-y-0.5 overflow-auto">
                      {progress.failedPages.map((p) => (
                        <li key={p.url} className="font-mono break-all">
                          {p.url} <span className="not-italic text-muted-foreground">— {p.reason}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}
            {progress.status === "error" && (
              <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>{progress.error}</span>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => navigate("/dashboard")}>Cancel</Button>
            <Button type="submit" disabled={loading || !knowledge.trim()}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create chatbot
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default NewChatbot;