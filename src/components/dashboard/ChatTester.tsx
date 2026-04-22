import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Send, Bot, User, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Msg = { role: "user" | "bot"; text: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;

export const ChatTester = ({ chatbotId, welcome }: { chatbotId: string; welcome: string }) => {
  const [messages, setMessages] = useState<Msg[]>([{ role: "bot", text: welcome }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [unanswered, setUnanswered] = useState<string>("");
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadSaved, setLeadSaved] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages([{ role: "bot", text: welcome }]);
    setShowLeadForm(false);
    setLeadSaved(false);
    setUnanswered("");
  }, [welcome, chatbotId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;
    setMessages((m) => [...m, { role: "user", text: q }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatbot_id: chatbotId, question: q }),
      });
      const body = await res.json();
      let text: string;
      let triggerLead = false;
      if (res.status === 402) text = body.message || "Monthly message limit reached.";
      else if (res.status === 429) text = "Too many requests, please try again shortly.";
      else if (!res.ok) text = body.error || "Something went wrong.";
      else {
        text = body.answer;
        triggerLead = !!body.needs_lead;
      }
      setMessages((m) => [...m, { role: "bot", text }]);
      if (triggerLead && !leadSaved) {
        setUnanswered(q);
        setShowLeadForm(true);
      }
    } catch {
      setMessages((m) => [...m, { role: "bot", text: "Network error." }]);
    } finally {
      setLoading(false);
    }
  };

  const submitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim()) return toast.error("Please enter your name.");
    if (!EMAIL_RE.test(leadEmail.trim())) return toast.error("Please enter a valid email.");
    setLeadSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("lead", {
        body: {
          chatbot_id: chatbotId,
          name: leadName.trim(),
          email: leadEmail.trim(),
          phone: leadPhone.trim() || null,
          unanswered_question: unanswered,
          needs_followup: true,
        },
      });
      if (error || (data && data.error)) {
        toast.error((data && data.error) || error?.message || "Could not save your info.");
        return;
      }
      setLeadSaved(true);
      setShowLeadForm(false);
      setMessages((m) => [
        ...m,
        { role: "bot", text: `Thanks ${leadName.trim()}! Our team will reach out to you shortly.` },
      ]);
    } finally {
      setLeadSubmitting(false);
    }
  };

  return (
    <div className="flex h-[520px] flex-col rounded-xl border border-border bg-card">
      <div className="border-b border-border bg-gradient-hero px-4 py-3 text-primary-foreground">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4" />
          <span className="text-sm font-semibold">Live preview</span>
        </div>
      </div>
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-secondary/30 p-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            {m.role === "bot" && (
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
              {m.text}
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
      {showLeadForm ? (
        <form onSubmit={submitLead} className="space-y-2 border-t border-border bg-background p-3">
          <p className="text-xs text-muted-foreground">
            Share your contact info and our team will follow up about your question.
          </p>
          <Input
            value={leadName}
            onChange={(e) => setLeadName(e.target.value)}
            placeholder="Your name"
            maxLength={100}
            required
          />
          <Input
            type="email"
            value={leadEmail}
            onChange={(e) => setLeadEmail(e.target.value)}
            placeholder="you@example.com"
            maxLength={255}
            required
          />
          <Input
            type="tel"
            value={leadPhone}
            onChange={(e) => setLeadPhone(e.target.value)}
            placeholder="Phone (optional)"
            maxLength={30}
          />
          <Button type="submit" className="w-full" disabled={leadSubmitting}>
            {leadSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
            Connect with team
          </Button>
        </form>
      ) : (
        <form onSubmit={send} className="flex gap-2 border-t border-border p-3">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question…"
            maxLength={1000}
            disabled={loading}
          />
          <Button type="submit" size="icon" disabled={loading || !input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      )}
    </div>
  );
};