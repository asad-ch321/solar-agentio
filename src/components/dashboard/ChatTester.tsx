import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Send, Bot, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Msg = { role: "user" | "assistant"; content: string };

const EMAIL_RE = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const PHONE_RE = /(\+?\d[\d\s().-]{7,}\d)/;
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;

// Heuristic name extractor — looks for "I'm X", "my name is X", or a short
// 1-3 word reply that is mostly letters.
function extractName(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  const patterns = [
    /\bmy name(?:'s| is)\s+([A-Za-z][A-Za-z'’\-]{1,30}(?:\s+[A-Za-z][A-Za-z'’\-]{1,30}){0,2})/i,
    /\bi(?:'m| am)\s+([A-Za-z][A-Za-z'’\-]{1,30}(?:\s+[A-Za-z][A-Za-z'’\-]{1,30}){0,2})/i,
    /\bcall me\s+([A-Za-z][A-Za-z'’\-]{1,30}(?:\s+[A-Za-z][A-Za-z'’\-]{1,30}){0,2})/i,
    /\bthis is\s+([A-Za-z][A-Za-z'’\-]{1,30}(?:\s+[A-Za-z][A-Za-z'’\-]{1,30}){0,2})/i,
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m) return cleanName(m[1]);
  }
  // Bare reply: "John", "John Smith"
  if (/^[A-Za-z][A-Za-z'’\-]{1,30}(?:\s+[A-Za-z][A-Za-z'’\-]{1,30}){0,2}[.!]?$/.test(t)) {
    return cleanName(t.replace(/[.!]+$/, ""));
  }
  return null;
}

function cleanName(s: string): string {
  return s
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
    .slice(0, 100);
}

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
    const w = (welcome || "").trim();
    const biz = (businessName || "").trim();
    const opener = w
      ? w
      : `Hi there! 👋 Welcome${biz ? ` to ${biz}` : ""}. I'm here to help you today!`;
    return `${opener}\n\nMay I know your name?`;
  }, [welcome, businessName]);

  const [messages, setMessages] = useState<Msg[]>([{ role: "assistant", content: greeting }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [visitorName, setVisitorName] = useState("");
  const [visitorEmail, setVisitorEmail] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [pendingUnanswered, setPendingUnanswered] = useState("");
  const [leadSaved, setLeadSaved] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Reset when bot changes
  useEffect(() => {
    setMessages([{ role: "assistant", content: greeting }]);
    setVisitorName("");
    setVisitorEmail("");
    setVisitorPhone("");
    setPendingUnanswered("");
    setLeadSaved(false);
  }, [chatbotId, greeting]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const saveLead = async (n: string, e: string, p: string, unanswered: string) => {
    if (leadSaved || !n || !e) return;
    try {
      const { error } = await supabase.functions.invoke("lead", {
        body: {
          chatbot_id: chatbotId,
          name: n,
          email: e,
          phone: p || null,
          unanswered_question: unanswered || null,
          needs_followup: !!unanswered,
        },
      });
      if (!error) setLeadSaved(true);
    } catch {
      /* silent */
    }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;

    // Capture visitor info from this turn (locally, naturally)
    let nextName = visitorName;
    let nextEmail = visitorEmail;
    let nextPhone = visitorPhone;

    if (!nextName) {
      const maybe = extractName(q);
      if (maybe) nextName = maybe;
    }
    const emailMatch = q.match(EMAIL_RE);
    if (emailMatch && !nextEmail) nextEmail = emailMatch[0].toLowerCase();
    const phoneMatch = q.match(PHONE_RE);
    if (phoneMatch && !nextPhone) nextPhone = phoneMatch[0].trim();

    if (nextName !== visitorName) setVisitorName(nextName);
    if (nextEmail !== visitorEmail) setVisitorEmail(nextEmail);
    if (nextPhone !== visitorPhone) setVisitorPhone(nextPhone);

    const newUserMsg: Msg = { role: "user", content: q };
    const history = [...messages, newUserMsg];
    setMessages(history);
    setInput("");
    setLoading(true);

    // Save the lead the moment we have name + email
    if (nextName && nextEmail && !leadSaved) {
      saveLead(nextName, nextEmail, nextPhone, pendingUnanswered);
    }

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatbot_id: chatbotId,
          question: q,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
          visitor: { name: nextName, email: nextEmail },
        }),
      });
      const body = await res.json();
      let text: string;
      if (res.status === 402) text = body.message || "Monthly message limit reached.";
      else if (res.status === 429) text = "Too many requests, please try again shortly.";
      else if (!res.ok) text = body.error || "Something went wrong.";
      else {
        text = body.answer;
        if (body.needs_lead && !pendingUnanswered) {
          setPendingUnanswered(q);
        }
      }
      setMessages((m) => [...m, { role: "assistant", content: text }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Network error." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-[520px] flex-col rounded-xl border border-border bg-card">
      <div className="border-b border-border bg-gradient-hero px-4 py-3 text-primary-foreground">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4" />
            <span className="text-sm font-semibold">Live preview</span>
          </div>
          {visitorName && (
            <span className="text-xs opacity-80">
              {visitorName}
              {visitorEmail ? ` · ${visitorEmail}` : ""}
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
        {loading && (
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
          placeholder="Type your message…"
          maxLength={1000}
          disabled={loading}
        />
        <Button type="submit" size="icon" disabled={loading || !input.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
};
