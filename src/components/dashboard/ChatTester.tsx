import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Send, Bot, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Msg = { role: "user" | "assistant"; content: string };
type Phase = "ask_name" | "ask_email" | "ask_phone" | "chat";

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
}: {
  chatbotId: string;
  welcome: string;
  businessName?: string;
}) => {
  const greeting = useMemo(() => {
    const biz = (businessName || "").trim();
    return `Hi there! 👋 Welcome${biz ? ` to ${biz}` : ""}!\n\nBefore we start, I'd love to know who I'm talking to.\n\nWhat's your name?`;
  }, [businessName]);

  const [messages, setMessages] = useState<Msg[]>([{ role: "assistant", content: greeting }]);
  const [phase, setPhase] = useState<Phase>("ask_name");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [leadId, setLeadId] = useState<string>("");
  const [savingLead, setSavingLead] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Reset whenever the bot or its welcome/business changes
  useEffect(() => {
    setMessages([{ role: "assistant", content: greeting }]);
    setPhase("ask_name");
    setName("");
    setEmail("");
    setPhone("");
    setLeadId("");
  }, [chatbotId, greeting]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const pushAssistant = (content: string) =>
    setMessages((m) => [...m, { role: "assistant", content }]);

  const saveLead = async (opts: {
    n: string;
    e: string;
    p: string;
    unanswered?: string;
    needsFollowup?: boolean;
  }) => {
    setSavingLead(true);
    try {
      const { error } = await supabase.functions.invoke("lead", {
        body: {
          chatbot_id: chatbotId,
          name: opts.n,
          email: opts.e,
          phone: opts.p || null,
          unanswered_question: opts.unanswered || null,
          needs_followup: !!opts.needsFollowup,
        },
      });
      if (!error) setLeadId("saved");
    } finally {
      setSavingLead(false);
    }
  };

  const handleIntake = async (raw: string) => {
    if (phase === "ask_name") {
      const n = cleanName(raw);
      if (!n || n.length < 2) {
        pushAssistant("Could you share your name so I know what to call you? 😊");
        return;
      }
      setName(n);
      pushAssistant(`Nice to meet you ${firstName(n)}!\n\nWhat's your email address?`);
      setPhase("ask_email");
      return;
    }
    if (phase === "ask_email") {
      const e = raw.trim().toLowerCase();
      if (!EMAIL_RE.test(e)) {
        pushAssistant("Hmm, that doesn't look like a valid email. Could you double-check it?");
        return;
      }
      setEmail(e);
      pushAssistant("And your phone number? (optional — just type *skip* if you'd rather not)");
      setPhase("ask_phone");
      return;
    }
    if (phase === "ask_phone") {
      const p = raw.trim();
      const phoneClean = /^skip$|^no$|^n\/a$/i.test(p) ? "" : p;
      setPhone(phoneClean);
      // Save the lead immediately
      await saveLead({ n: name, e: email, p: phoneClean });
      pushAssistant(`Perfect! How can I help you today, ${firstName(name)}? 😊`);
      setPhase("chat");
      return;
    }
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
          visitor: { name, email },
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
      pushAssistant(text);

      if (needsFollowup) {
        // Flag the existing lead row for follow-up with the unanswered question
        void saveLead({ n: name, e: email, p: phone, unanswered: q, needsFollowup: true });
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
    if (phase === "chat") {
      void handleChat(q);
    } else {
      void handleIntake(q);
    }
  };

  const placeholder =
    phase === "ask_name"
      ? "Type your name…"
      : phase === "ask_email"
        ? "you@example.com"
        : phase === "ask_phone"
          ? "+1 555 0100 or 'skip'"
          : "Type your message…";

  return (
    <div className="flex h-[520px] flex-col rounded-xl border border-border bg-card">
      <div className="border-b border-border bg-gradient-hero px-4 py-3 text-primary-foreground">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4" />
            <span className="text-sm font-semibold">Live preview</span>
          </div>
          {name && (
            <span className="text-xs opacity-80">
              {name}
              {email ? ` · ${email}` : ""}
            </span>
          )}
        </div>
      </div>
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-secondary/30 p-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            {m.role === "assistant" && (
              <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Bot className="h-3.5 w-3.5" />
              </div>
            )}
            <div
              className={`max-w-[75%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                m.role === "user"
                  ? "rounded-br-sm bg-primary text-primary-foreground"
                  : "rounded-bl-sm border border-border bg-background"
              }`}
            >
              {m.content}
            </div>
            {m.role === "user" && (
              <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <User className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
        ))}
        {(loading || savingLead) && (
          <div className="flex gap-2">
            <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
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
          type={phase === "ask_email" ? "email" : phase === "ask_phone" ? "tel" : "text"}
          autoComplete={
            phase === "ask_name"
              ? "name"
              : phase === "ask_email"
                ? "email"
                : phase === "ask_phone"
                  ? "tel"
                  : "off"
          }
        />
        <Button type="submit" size="icon" disabled={loading || savingLead || !input.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
};
