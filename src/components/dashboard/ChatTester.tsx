import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Send, Bot, User, ThumbsUp, ThumbsDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  Appearance,
  BUBBLE_PX,
  DEFAULT_APPEARANCE,
  DEFAULT_LEAD_FIELDS,
  FIELD_PROMPTS,
  FONT_STACKS,
  LeadField,
} from "@/lib/chatbot-config";

type Msg = {
  role: "user" | "assistant";
  content: string;
  message_id?: string | null;
  feedback?: "up" | "down" | null;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;

const cleanName = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
    .slice(0, 100);

const firstName = (s: string) => (s ? s.split(/\s+/)[0] : "");

export const ChatTester = ({
  chatbotId,
  welcome,
  businessName,
  leadFields = DEFAULT_LEAD_FIELDS,
  appearance = DEFAULT_APPEARANCE,
  isPro = false,
}: {
  chatbotId: string;
  welcome: string;
  businessName?: string;
  leadFields?: LeadField[];
  appearance?: Appearance;
  isPro?: boolean;
}) => {
  // The list of field-asking steps, in order, only enabled ones.
  const intakeFields = useMemo(
    () => leadFields.filter((f) => f.enabled),
    [leadFields],
  );

  const greeting = useMemo(() => {
    const biz = (businessName || "").trim();
    const head = `Hi there! 👋 Welcome${biz ? ` to ${biz}` : ""}!`;
    if (intakeFields.length === 0) {
      return `${head}\n\n${welcome || "How can I help you today?"}`;
    }
    const first = intakeFields[0];
    return `${head}\n\n${FIELD_PROMPTS[first.key]("")}`;
  }, [businessName, intakeFields, welcome]);

  const [messages, setMessages] = useState<Msg[]>([{ role: "assistant", content: greeting }]);
  // -1 = chatting; otherwise = which field index we're collecting
  const [stepIdx, setStepIdx] = useState<number>(intakeFields.length === 0 ? -1 : 0);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [savingLead, setSavingLead] = useState(false);
  const [collected, setCollected] = useState<Record<string, string>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  // Reset whenever the bot/intake config changes
  useEffect(() => {
    setMessages([{ role: "assistant", content: greeting }]);
    setStepIdx(intakeFields.length === 0 ? -1 : 0);
    setCollected({});
  }, [chatbotId, greeting, intakeFields.length]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const pushAssistant = (content: string) =>
    setMessages((m) => [...m, { role: "assistant", content }]);

  const pushAssistantWithId = (content: string, message_id: string | null) =>
    setMessages((m) => [...m, { role: "assistant", content, message_id, feedback: null }]);

  const sendFeedback = async (idx: number, value: "up" | "down") => {
    const msg = messages[idx];
    if (!msg?.message_id) return;
    const next = msg.feedback === value ? null : value;
    setMessages((curr) => curr.map((m, i) => (i === idx ? { ...m, feedback: next } : m)));
    try {
      await fetch(`${SUPABASE_URL}/functions/v1/message-feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message_id: msg.message_id, feedback: next }),
      });
    } catch {
      /* fail silently for tester */
    }
  };

  const saveLead = async (
    data: Record<string, string>,
    opts: { unanswered?: string; needsFollowup?: boolean } = {},
  ) => {
    if (!data.email) return;
    setSavingLead(true);
    try {
      const { name, email, phone, ...rest } = data;
      await supabase.functions.invoke("lead", {
        body: {
          chatbot_id: chatbotId,
          name: name || "Visitor",
          email,
          phone: phone || null,
          extras: rest,
          unanswered_question: opts.unanswered || null,
          needs_followup: !!opts.needsFollowup,
        },
      });
    } finally {
      setSavingLead(false);
    }
  };

  const askNext = (idx: number, data: Record<string, string>) => {
    if (idx >= intakeFields.length) {
      void saveLead(data);
      pushAssistant(
        `Perfect! ${welcome || "How can I help you today?"}${data.name ? ` 😊` : ""}`,
      );
      setStepIdx(-1);
      return;
    }
    const f = intakeFields[idx];
    pushAssistant(FIELD_PROMPTS[f.key](firstName(data.name || "")));
    setStepIdx(idx);
  };

  const handleIntake = (raw: string) => {
    const f = intakeFields[stepIdx];
    if (!f) return;
    const value = raw.trim();
    const isSkip = /^(skip|no|n\/a)$/i.test(value);

    if (!value || (isSkip && f.required)) {
      pushAssistant(`That's required to continue — could you share your ${f.label.toLowerCase()}?`);
      return;
    }

    if (f.key === "name") {
      const n = cleanName(value);
      if (n.length < 2) {
        pushAssistant("Could you share your name so I know what to call you? 😊");
        return;
      }
      const next = { ...collected, name: n };
      setCollected(next);
      askNext(stepIdx + 1, next);
      return;
    }
    if (f.key === "email") {
      const e = value.toLowerCase();
      if (!EMAIL_RE.test(e)) {
        pushAssistant("Hmm, that doesn't look like a valid email. Could you double-check it?");
        return;
      }
      const next = { ...collected, email: e };
      setCollected(next);
      askNext(stepIdx + 1, next);
      return;
    }

    // Optional/skippable fields
    const stored = isSkip && !f.required ? "" : value.slice(0, 200);
    const storeKey =
      f.key === "custom" ? f.custom_id || `custom_${stepIdx}` : f.key;
    const next = { ...collected, [storeKey]: stored };
    setCollected(next);
    askNext(stepIdx + 1, next);
  };

  const handleChat = async (q: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatbot_id: chatbotId,
          question: q,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
          visitor: { name: collected.name || "", email: collected.email || "" },
        }),
      });
      const body = await res.json();
      let text: string;
      let needsFollowup = false;
      if (res.status === 402) text = body.message || "Monthly message limit reached.";
      else if (res.status === 429) text = "Too many requests, please try again shortly.";
      else if (!res.ok) text = body.error || "Something went wrong.";
      else {
        text = body.answer;
        needsFollowup = !!body.needs_followup;
      }
      pushAssistantWithId(text, body.message_id ?? null);

      if (needsFollowup) {
        void saveLead(collected, { unanswered: q, needsFollowup: true });
      }
    } catch {
      pushAssistant("Network error.");
    } finally {
      setLoading(false);
    }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading || savingLead) return;
    setMessages((m) => [...m, { role: "user", content: q }]);
    setInput("");
    if (stepIdx === -1) {
      void handleChat(q);
    } else {
      handleIntake(q);
    }
  };

  // Visual styling driven by appearance settings
  const dark = appearance.theme === "dark";
  const winText = dark ? "#e2e8f0" : "#0f172a";
  const fontStack = FONT_STACKS[appearance.font_family];
  const showBranding = isPro ? appearance.show_branding : true;

  const currentField = stepIdx >= 0 ? intakeFields[stepIdx] : null;
  const placeholder =
    currentField?.key === "name"
      ? "Type your name…"
      : currentField?.key === "email"
        ? "you@example.com"
        : currentField?.key === "phone"
          ? "+1 555 0100"
          : currentField
            ? `Type your ${currentField.label.toLowerCase()}${!currentField.required ? " (or 'skip')" : ""}`
            : "Type your message…";

  return (
    <div
      className="flex h-[560px] flex-col rounded-xl border border-border"
      style={{ background: dark ? "#0f172a" : "#ffffff", fontFamily: fontStack, color: winText }}
    >
      <div
        className="flex items-center justify-between gap-2 px-4 py-3"
        style={{ background: appearance.header_bg, color: appearance.header_text_color }}
      >
        <div className="flex items-center gap-2 overflow-hidden">
          {appearance.header_logo_url ? (
            <img
              src={appearance.header_logo_url}
              alt=""
              className="h-7 w-7 flex-shrink-0 rounded-md bg-white/20 object-cover"
            />
          ) : (
            <Bot className="h-4 w-4" />
          )}
          <span className="truncate text-sm font-semibold">
            {appearance.header_text || businessName || "Live preview"}
          </span>
        </div>
        {collected.name && (
          <span className="text-xs opacity-80">{collected.name}</span>
        )}
      </div>
      <div
        ref={scrollRef}
        className="flex-1 space-y-3 overflow-y-auto p-4"
        style={{ background: appearance.chat_bg }}
      >
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            {m.role === "assistant" && (
              appearance.bot_avatar_url ? (
                <img
                  src={appearance.bot_avatar_url}
                  alt=""
                  className="h-7 w-7 flex-shrink-0 rounded-full object-cover"
                />
              ) : (
                <div
                  className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full"
                  style={{ background: appearance.bubble_color, color: "#fff" }}
                >
                  <Bot className="h-3.5 w-3.5" />
                </div>
              )
            )}
            <div className="flex flex-col gap-1 max-w-[75%]">
              <div
                className={`whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                  m.role === "user" ? "rounded-br-sm" : "rounded-bl-sm border border-border"
                }`}
                style={{
                  background:
                    m.role === "user"
                      ? appearance.user_bubble_color
                      : appearance.bot_bubble_color,
                  color: m.role === "user" ? "#fff" : winText,
                }}
              >
                {m.content}
              </div>
              {m.role === "assistant" && m.message_id && (
                <div className="flex items-center gap-1 pl-1 opacity-70 hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => sendFeedback(i, "up")}
                    className={`rounded p-1 hover:bg-black/5 ${m.feedback === "up" ? "text-green-600" : "text-muted-foreground"}`}
                    aria-label="Helpful"
                  >
                    <ThumbsUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => sendFeedback(i, "down")}
                    className={`rounded p-1 hover:bg-black/5 ${m.feedback === "down" ? "text-red-600" : "text-muted-foreground"}`}
                    aria-label="Not helpful"
                  >
                    <ThumbsDown className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
            {m.role === "user" && (
              <div
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-white"
                style={{ background: appearance.user_bubble_color }}
              >
                <User className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
        ))}
        {(loading || savingLead) && (
          <div className="flex gap-2">
            <div
              className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-white"
              style={{ background: appearance.bubble_color }}
            >
              <Bot className="h-3.5 w-3.5" />
            </div>
            <div className="rounded-2xl rounded-bl-sm border border-border bg-background px-3 py-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
            </div>
          </div>
        )}
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-border p-3">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          maxLength={1000}
          disabled={loading || savingLead}
          type={
            currentField?.key === "email"
              ? "email"
              : currentField?.key === "phone"
                ? "tel"
                : "text"
          }
        />
        <Button
          type="submit"
          size="icon"
          disabled={loading || savingLead || !input.trim()}
          style={{ background: appearance.bubble_color }}
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
      {showBranding && (
        <div className="border-t border-border bg-background py-1.5 text-center text-[10px] text-muted-foreground">
          Powered by <span className="font-semibold">SolarChatbot AI</span>
        </div>
      )}
    </div>
  );
};
