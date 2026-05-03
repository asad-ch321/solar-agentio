import { useRef, useState } from "react";
import { Lock, Upload, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Appearance, FONT_STACKS, BUBBLE_PX } from "@/lib/chatbot-config";
import { LivePreview } from "./LivePreview";

type Props = {
  appearance: Appearance;
  onChange: (patch: Partial<Appearance>) => void;
  isPro: boolean;
  userId: string;
  chatbotId: string;
  botName: string;
  welcome: string;
};

/** Field wrapper that visually locks the control for free users. */
const ProGate = ({
  isPro,
  children,
  label,
}: {
  isPro: boolean;
  children: React.ReactNode;
  label?: string;
}) => {
  if (isPro) return <>{children}</>;
  return (
    <div className="relative">
      <div className="pointer-events-none select-none opacity-50">{children}</div>
      <div className="absolute inset-0 flex items-center justify-center rounded-md bg-background/40 backdrop-blur-[1px]">
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-500/30">
          <Lock className="h-3 w-3" /> Pro {label ? `· ${label}` : "Feature"}
        </span>
      </div>
    </div>
  );
};

const ColorRow = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) => (
  <div className="space-y-2">
    <Label>{label}</Label>
    <div className="flex items-center gap-2">
      <Input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-14 cursor-pointer p-1"
      />
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  </div>
);

const ImageUpload = ({
  label,
  hint,
  value,
  userId,
  chatbotId,
  slot,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  userId: string;
  chatbotId: string;
  slot: string;
  onChange: (url: string) => void;
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image must be under 2 MB");
      return;
    }
    setBusy(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const path = `${userId}/${chatbotId}/${slot}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("chatbot-assets")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (error) {
        toast.error(error.message);
        return;
      }
      const { data } = supabase.storage.from("chatbot-assets").getPublicUrl(path);
      onChange(data.publicUrl);
      toast.success("Uploaded");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
          {value ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <Upload className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
        <div className="flex flex-1 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="mr-2 h-3.5 w-3.5" />
            )}
            {value ? "Replace" : "Upload"}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange("")}
            >
              <X className="mr-1 h-3.5 w-3.5" /> Remove
            </Button>
          )}
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">{hint}</p>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
          e.target.value = "";
        }}
      />
    </div>
  );
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="space-y-4 rounded-xl border border-border bg-card p-5">
    <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-muted-foreground">
      {title}
    </h3>
    {children}
  </div>
);

export const AppearanceEditor = ({
  appearance,
  onChange,
  isPro,
  userId,
  chatbotId,
  botName,
  welcome,
}: Props) => {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        {!isPro && (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-amber-500/30 bg-amber-50/50 p-4 dark:bg-amber-500/5">
            <div>
              <p className="font-semibold">Unlock full branding control</p>
              <p className="text-xs text-muted-foreground">
                Free plan: basic color picker only. Upgrade to customize logos, fonts,
                colors, bubble shape, and remove the SolarChatbot AI badge.
              </p>
            </div>
            <Button asChild size="sm">
              <Link to="/dashboard/billing">Upgrade to Pro</Link>
            </Button>
          </div>
        )}

        <Section title="Chat bubble">
          <div className="grid gap-4 md:grid-cols-2">
            <ColorRow
              label="Bubble color"
              value={appearance.bubble_color}
              onChange={(v) => onChange({ bubble_color: v, primary_color: v })}
            />
            <ProGate isPro={isPro}>
              <div className="space-y-2">
                <Label>Bubble position</Label>
                <Select
                  value={appearance.bubble_position}
                  onValueChange={(v) =>
                    onChange({ bubble_position: v as Appearance["bubble_position"] })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bottom-right">Bottom right</SelectItem>
                    <SelectItem value="bottom-left">Bottom left</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </ProGate>
            <ProGate isPro={isPro}>
              <div className="space-y-2">
                <Label>Bubble size</Label>
                <Select
                  value={appearance.bubble_size}
                  onValueChange={(v) =>
                    onChange({ bubble_size: v as Appearance["bubble_size"] })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="small">Small (48px)</SelectItem>
                    <SelectItem value="medium">Medium (60px)</SelectItem>
                    <SelectItem value="large">Large (72px)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </ProGate>
            <ProGate isPro={isPro} label="Custom icon">
              <ImageUpload
                label="Bubble icon"
                hint="PNG or SVG, square, under 2 MB. Replaces the default chat icon."
                value={appearance.bubble_icon_url}
                userId={userId}
                chatbotId={chatbotId}
                slot="bubble"
                onChange={(url) => onChange({ bubble_icon_url: url })}
              />
            </ProGate>
          </div>
        </Section>

        <Section title="Chat window">
          <div className="grid gap-4 md:grid-cols-2">
            <ProGate isPro={isPro}>
              <ColorRow
                label="Header background"
                value={appearance.header_bg}
                onChange={(v) => onChange({ header_bg: v })}
              />
            </ProGate>
            <ProGate isPro={isPro}>
              <ColorRow
                label="Header text color"
                value={appearance.header_text_color}
                onChange={(v) => onChange({ header_text_color: v })}
              />
            </ProGate>
            <div className="space-y-2 md:col-span-2">
              <Label>Header text</Label>
              <Input
                value={appearance.header_text}
                onChange={(e) => onChange({ header_text: e.target.value })}
                placeholder={botName}
                maxLength={60}
              />
              <p className="text-[11px] text-muted-foreground">
                Defaults to your chatbot name when empty.
              </p>
            </div>
            <ProGate isPro={isPro} label="Logo upload">
              <ImageUpload
                label="Business logo (in header)"
                hint="Shown next to the header text. Recommended 64×64."
                value={appearance.header_logo_url}
                userId={userId}
                chatbotId={chatbotId}
                slot="logo"
                onChange={(url) => onChange({ header_logo_url: url })}
              />
            </ProGate>
            <ProGate isPro={isPro} label="Avatar">
              <ImageUpload
                label="Agent avatar"
                hint="Shown next to every Agent message."
                value={appearance.bot_avatar_url}
                userId={userId}
                chatbotId={chatbotId}
                slot="avatar"
                onChange={(url) => onChange({ bot_avatar_url: url })}
              />
            </ProGate>
            <ProGate isPro={isPro}>
              <ColorRow
                label="Chat background"
                value={appearance.chat_bg}
                onChange={(v) => onChange({ chat_bg: v })}
              />
            </ProGate>
            <ProGate isPro={isPro}>
              <ColorRow
                label="User message bubble"
                value={appearance.user_bubble_color}
                onChange={(v) => onChange({ user_bubble_color: v })}
              />
            </ProGate>
            <ProGate isPro={isPro}>
              <ColorRow
                label="Agent message bubble"
                value={appearance.bot_bubble_color}
                onChange={(v) => onChange({ bot_bubble_color: v })}
              />
            </ProGate>
            <div className="space-y-2">
              <Label>Theme</Label>
              <Select
                value={appearance.theme}
                onValueChange={(v) => onChange({ theme: v as Appearance["theme"] })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </Section>

        <Section title="Typography">
          <ProGate isPro={isPro} label="Font selection">
            <div className="space-y-2">
              <Label>Font style</Label>
              <Select
                value={appearance.font_family}
                onValueChange={(v) =>
                  onChange({ font_family: v as Appearance["font_family"] })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(
                    Object.entries(FONT_STACKS) as [
                      Appearance["font_family"],
                      string,
                    ][]
                  ).map(([k, stack]) => (
                    <SelectItem key={k} value={k} style={{ fontFamily: stack }}>
                      {k.charAt(0).toUpperCase() + k.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </ProGate>
        </Section>

        <Section title="Branding">
          {isPro ? (
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label className="text-sm">Show "Powered by SolarChatbot AI" badge</Label>
                <p className="text-[11px] text-muted-foreground">
                  Toggle off to remove the SolarChatbot AI footer from your chat widget.
                </p>
              </div>
              <Switch
                checked={appearance.show_branding}
                onCheckedChange={(v) => onChange({ show_branding: v })}
              />
            </div>
          ) : (
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Powered by SolarChatbot AI</span>{" "}
              is shown at the bottom of every chat on the Free plan and cannot be removed.{" "}
              <Link to="/dashboard/billing" className="font-semibold text-primary hover:underline">
                Upgrade to Pro
              </Link>{" "}
              to hide it.
            </div>
          )}
        </Section>
      </div>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Live preview
        </p>
        <LivePreview
          appearance={appearance}
          isPro={isPro}
          botName={botName}
          welcome={welcome}
        />
        <p className="mt-2 text-[11px] text-muted-foreground">
          Bubble size: {BUBBLE_PX[appearance.bubble_size]}px ·{" "}
          {appearance.bubble_position === "bottom-left" ? "Bottom left" : "Bottom right"}
        </p>
      </div>
    </div>
  );
};
