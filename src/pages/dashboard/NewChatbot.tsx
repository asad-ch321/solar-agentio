import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Globe, CheckCircle2, Download } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const NewChatbot = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [welcome, setWelcome] = useState("Hi! How can I help you today?");
  const [knowledge, setKnowledge] = useState("");
  const [loading, setLoading] = useState(false);
  const [siteUrl, setSiteUrl] = useState("");
  const [crawling, setCrawling] = useState(false);
  const [crawlStage, setCrawlStage] = useState<string>("");
  const [crawlInfo, setCrawlInfo] = useState<{ url: string; chars: number; pages: number; pageList: string[] } | null>(null);

  const handleCrawl = async () => {
    if (!siteUrl.trim()) {
      toast.error("Please enter a website URL");
      return;
    }
    setCrawling(true);
    setCrawlInfo(null);
    setKnowledge("");
    setCrawlStage("Crawling your website…");
    try {
      const { data, error } = await supabase.functions.invoke("crawl-site", {
        body: { url: siteUrl.trim() },
      });
      if (error) {
        // Try to surface server-side error message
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
      setKnowledge(data.text);
      const pageCount = data.pages_crawled ?? 1;
      setCrawlStage(`Found ${pageCount} page${pageCount === 1 ? "" : "s"} — Training complete!`);
      setCrawlInfo({
        url: data.source_url ?? siteUrl,
        chars: data.length ?? data.text.length,
        pages: pageCount,
        pageList: data.pages ?? [],
      });
      toast.success(`Trained on ${pageCount} page${pageCount === 1 ? "" : "s"}. Your AI is ready!`);
    } finally {
      setCrawling(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!knowledge.trim()) {
      toast.error("Please import a website first so the AI knows what to answer.");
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
        source_url: crawlInfo?.url ?? siteUrl.trim(),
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
              We'll fetch your site and let the AI learn it. JavaScript-only sites or pages behind login may not work.
            </p>
            {crawling && (
              <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{crawlStage || "Crawling your website…"} This usually takes 10–20 seconds.</span>
              </div>
            )}
            {crawlInfo && !crawling && (
              <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                <div className="space-y-1">
                  <div>
                    Training complete! AI learned from <span className="font-semibold">{crawlInfo.pages}</span> page
                    {crawlInfo.pages === 1 ? "" : "s"} ({crawlInfo.chars.toLocaleString()} characters) on{" "}
                    <span className="font-mono">{crawlInfo.url}</span>.
                  </div>
                  {crawlInfo.pageList.length > 1 && (
                    <details className="text-muted-foreground">
                      <summary className="cursor-pointer">View crawled pages</summary>
                      <ul className="ml-4 mt-1 list-disc space-y-0.5">
                        {crawlInfo.pageList.map((p) => (
                          <li key={p} className="font-mono break-all">{p}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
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