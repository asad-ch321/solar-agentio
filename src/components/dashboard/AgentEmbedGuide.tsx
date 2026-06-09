import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Check, Copy, Code2, Globe, ShoppingBag, Sparkles } from "lucide-react";
import { toast } from "sonner";

const CodeBlock = ({ code }: { code: string }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success("Code copied to clipboard");
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-[hsl(var(--secondary))]/60">
      <pre className="overflow-x-auto p-4 pr-14 text-xs leading-relaxed">
        <code className="font-mono text-foreground">{code}</code>
      </pre>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={copy}
        className="absolute right-2 top-2 h-8 w-8 p-0"
        aria-label="Copy code"
      >
        {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  );
};

const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <li className="flex gap-3">
    <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
      {n}
    </span>
    <span className="text-sm text-muted-foreground">{children}</span>
  </li>
);

export const AgentEmbedGuide = ({ botId }: { botId: string }) => {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://solaragentio.com";
  const snippet = `<script src="${origin}/embed.js" data-bot-id="${botId}" defer></script>`;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-display text-lg font-semibold">Add this Agent to your website</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          This snippet is pre-filled with this Agent's ID. Pick your platform and follow the steps.
        </p>
      </div>

      <Tabs defaultValue="html" className="w-full">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
          <TabsTrigger value="html" className="gap-2">
            <Code2 className="h-4 w-4" /> HTML / Any site
          </TabsTrigger>
          <TabsTrigger value="wordpress" className="gap-2">
            <Globe className="h-4 w-4" /> WordPress
          </TabsTrigger>
          <TabsTrigger value="shopify" className="gap-2">
            <ShoppingBag className="h-4 w-4" /> Shopify
          </TabsTrigger>
          <TabsTrigger value="wix" className="gap-2">
            <Sparkles className="h-4 w-4" /> Wix
          </TabsTrigger>
        </TabsList>

        <TabsContent value="html" className="mt-6 rounded-xl border border-border bg-card p-6">
          <h4 className="font-display text-base font-semibold">HTML / Any website</h4>
          <ol className="mt-4 space-y-2">
            <Step n={1}>Open your site's HTML.</Step>
            <Step n={2}>
              Paste this one line of code right before the closing{" "}
              <code className="rounded bg-secondary px-1 py-0.5 text-xs">&lt;/body&gt;</code> tag.
            </Step>
            <Step n={3}>Save and publish — the chat bubble appears automatically.</Step>
          </ol>
          <div className="mt-4">
            <CodeBlock code={snippet} />
          </div>
        </TabsContent>

        <TabsContent value="wordpress" className="mt-6 rounded-xl border border-border bg-card p-6">
          <h4 className="font-display text-base font-semibold">WordPress</h4>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-semibold">Option A — Theme Editor</p>
              <ol className="space-y-2">
                <Step n={1}>Go to <strong>Appearance → Theme Editor</strong>.</Step>
                <Step n={2}>Open <code className="rounded bg-secondary px-1 py-0.5 text-xs">footer.php</code>.</Step>
                <Step n={3}>Paste the code before <code className="rounded bg-secondary px-1 py-0.5 text-xs">&lt;/body&gt;</code>.</Step>
                <Step n={4}>Save the file.</Step>
              </ol>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold">Option B — Plugin (recommended)</p>
              <ol className="space-y-2">
                <Step n={1}>Install the <strong>Insert Headers and Footers</strong> plugin.</Step>
                <Step n={2}>Open the plugin's settings.</Step>
                <Step n={3}>Paste the code in the <strong>Footer</strong> section.</Step>
                <Step n={4}>Save changes.</Step>
              </ol>
            </div>
          </div>
          <div className="mt-6">
            <CodeBlock code={snippet} />
          </div>
        </TabsContent>

        <TabsContent value="shopify" className="mt-6 rounded-xl border border-border bg-card p-6">
          <h4 className="font-display text-base font-semibold">Shopify</h4>
          <ol className="mt-4 space-y-2">
            <Step n={1}>Go to <strong>Online Store → Themes</strong>.</Step>
            <Step n={2}>Click <strong>Edit code</strong> on your active theme.</Step>
            <Step n={3}>Open <code className="rounded bg-secondary px-1 py-0.5 text-xs">theme.liquid</code>.</Step>
            <Step n={4}>Paste the code right before <code className="rounded bg-secondary px-1 py-0.5 text-xs">&lt;/body&gt;</code> and save.</Step>
          </ol>
          <div className="mt-4">
            <CodeBlock code={snippet} />
          </div>
        </TabsContent>

        <TabsContent value="wix" className="mt-6 rounded-xl border border-border bg-card p-6">
          <h4 className="font-display text-base font-semibold">Wix</h4>
          <ol className="mt-4 space-y-2">
            <Step n={1}>Go to <strong>Settings → Custom Code</strong> in your Wix dashboard.</Step>
            <Step n={2}>Click <strong>+ Add Custom Code</strong>.</Step>
            <Step n={3}>Paste the snippet and set placement to <strong>Body — end</strong>.</Step>
            <Step n={4}>Apply to <strong>All pages</strong> and save.</Step>
          </ol>
          <div className="mt-4">
            <CodeBlock code={snippet} />
          </div>
        </TabsContent>
      </Tabs>

      <p className="text-xs text-muted-foreground">
        The chat widget will appear in the bottom-right corner of your site, branded with this Agent's name and welcome message.
      </p>
    </div>
  );
};