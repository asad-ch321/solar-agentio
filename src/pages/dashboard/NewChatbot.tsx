import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Globe, FileText, Download } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

const NewChatbot = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [welcome, setWelcome] = useState("Hi! How can I help you today?");
  const [faq, setFaq] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"manual" | "url">("manual");
  const [siteUrl, setSiteUrl] = useState("");
  const [crawling, setCrawling] = useState(false);
  const [crawlInfo, setCrawlInfo] = useState<{ url: string; chars: number } | null>(null);

  const handleCrawl = async () => {
    if (!siteUrl.trim()) {
      toast.error("Please enter a website URL");
      return;
    }
    setCrawling(true);
    setCrawlInfo(null);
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
      setFaq(data.text);
      setCrawlInfo({ url: data.source_url ?? siteUrl, chars: data.length ?? data.text.length });
      toast.success("Website content imported! Review below before saving.");
    } finally {
      setCrawling(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!faq.trim()) {
      toast.error("Please add FAQ content or import from a website first.");
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("chatbots")
      .insert({ user_id: user.id, name, welcome_message: welcome, faq_data: faq })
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
            <Label>Knowledge base</Label>
            <Tabs value={mode} onValueChange={(v) => setMode(v as "manual" | "url")}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="manual" className="gap-2">
                  <FileText className="h-4 w-4" /> Paste FAQs
                </TabsTrigger>
                <TabsTrigger value="url" className="gap-2">
                  <Globe className="h-4 w-4" /> Import from website
                </TabsTrigger>
              </TabsList>

              <TabsContent value="url" className="mt-4 space-y-3">
                <div className="flex gap-2">
                  <Input
                    type="url"
                    placeholder="https://yourcompany.com"
                    value={siteUrl}
                    onChange={(e) => setSiteUrl(e.target.value)}
                    disabled={crawling}
                  />
                  <Button type="button" onClick={handleCrawl} disabled={crawling}>
                    {crawling ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Crawling…</>
                    ) : (
                      <><Download className="mr-2 h-4 w-4" /> Fetch</>
                    )}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  We'll fetch the page and extract its text. JavaScript-only sites or pages behind login may not work.
                </p>
                {crawlInfo && (
                  <div className="rounded-md border border-border bg-muted/40 p-3 text-xs">
                    Imported <span className="font-semibold">{crawlInfo.chars.toLocaleString()}</span> characters from{" "}
                    <span className="font-mono">{crawlInfo.url}</span>. Review and edit below.
                  </div>
                )}
              </TabsContent>

              <TabsContent value="manual" className="mt-4">
                <p className="text-xs text-muted-foreground">
                  Add Q&amp;A content the AI can answer from. You can also import from a website above.
                </p>
              </TabsContent>
            </Tabs>

            <Textarea
              id="faq"
              rows={12}
              value={faq}
              onChange={(e) => setFaq(e.target.value)}
              placeholder={`Q: What are your hours?\nA: We're open Mon-Fri, 9am-6pm.\n\nQ: Do you ship internationally?\nA: Yes, to over 50 countries.`}
            />
            <p className="text-xs text-muted-foreground">The AI will only answer based on this content.</p>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => navigate("/dashboard")}>Cancel</Button>
            <Button type="submit" disabled={loading}>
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