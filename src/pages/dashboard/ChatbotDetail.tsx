import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Copy, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ChatTester } from "@/components/dashboard/ChatTester";

type Bot = {
  id: string;
  name: string;
  welcome_message: string;
  faq_data: string;
  is_active: boolean;
};

const ChatbotDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [bot, setBot] = useState<Bot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data, error } = await supabase.from("chatbots").select("*").eq("id", id).maybeSingle();
      if (error || !data) {
        toast.error("Chatbot not found");
        navigate("/dashboard");
        return;
      }
      setBot(data as Bot);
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
        faq_data: bot.faq_data,
        is_active: bot.is_active,
      })
      .eq("id", bot.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Saved");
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
            <div className="space-y-2">
              <Label>FAQ data</Label>
              <Textarea rows={14} value={bot.faq_data} onChange={(e) => setBot({ ...bot, faq_data: e.target.value })} />
              <p className="text-xs text-muted-foreground">The AI answers strictly from this content.</p>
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
            <ChatTester chatbotId={bot.id} welcome={bot.welcome_message} />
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