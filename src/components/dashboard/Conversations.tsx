import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Loader2,
  MessageSquare,
  Search,
  ThumbsUp,
  ThumbsDown,
  StickyNote,
  Save,
  User,
  Bot,
} from "lucide-react";

type Message = {
  id: string;
  question: string;
  answer: string;
  created_at: string;
  visitor_id: string | null;
  visitor_name: string | null;
  visitor_email: string | null;
  feedback: "up" | "down" | null;
  owner_note: string | null;
};

type ConversationGroup = {
  key: string;
  visitor_name: string;
  visitor_email: string;
  messages: Message[];
  last_at: string;
};

function groupByVisitor(msgs: Message[]): ConversationGroup[] {
  const map = new Map<string, ConversationGroup>();
  for (const m of msgs) {
    const key = m.visitor_id || m.visitor_email || `anon-${m.id}`;
    const existing = map.get(key);
    if (existing) {
      existing.messages.push(m);
      if (m.created_at > existing.last_at) existing.last_at = m.created_at;
    } else {
      map.set(key, {
        key,
        visitor_name: m.visitor_name || "Anonymous visitor",
        visitor_email: m.visitor_email || "",
        messages: [m],
        last_at: m.created_at,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.last_at.localeCompare(a.last_at));
}

export function Conversations({ chatbotId }: { chatbotId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("messages")
      .select("id, question, answer, created_at, visitor_id, visitor_name, visitor_email, feedback, owner_note")
      .eq("chatbot_id", chatbotId)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) toast.error("Could not load conversations");
    setMessages((data as Message[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatbotId]);

  const groups = useMemo(() => {
    const filtered = search.trim()
      ? messages.filter((m) => {
          const q = search.toLowerCase();
          return (
            m.question.toLowerCase().includes(q) ||
            m.answer.toLowerCase().includes(q) ||
            (m.visitor_name || "").toLowerCase().includes(q) ||
            (m.visitor_email || "").toLowerCase().includes(q)
          );
        })
      : messages;
    return groupByVisitor(filtered);
  }, [messages, search]);

  const active = groups.find((g) => g.key === activeKey) || groups[0];

  const saveNote = async (msgId: string) => {
    const note = noteDrafts[msgId] ?? "";
    const { error } = await supabase.from("messages").update({ owner_note: note }).eq("id", msgId);
    if (error) {
      toast.error("Could not save note");
      return;
    }
    toast.success("Note saved");
    setMessages((curr) => curr.map((m) => (m.id === msgId ? { ...m, owner_note: note } : m)));
    setNoteDrafts((d) => {
      const next = { ...d };
      delete next[msgId];
      return next;
    });
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-card p-12 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-12 text-center">
        <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground" />
        <p className="mt-3 text-sm text-muted-foreground">No conversations yet. Once visitors chat with your bot, you'll see them here.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="grid md:grid-cols-[280px_1fr] min-h-[500px]">
        {/* Sidebar — visitor list */}
        <div className="border-r border-border bg-background/50 flex flex-col max-h-[600px]">
          <div className="p-3 border-b border-border">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9"
              />
            </div>
          </div>
          <ul className="overflow-y-auto flex-1 divide-y divide-border">
            {groups.map((g) => {
              const isActive = active?.key === g.key;
              return (
                <li key={g.key}>
                  <button
                    type="button"
                    onClick={() => setActiveKey(g.key)}
                    className={`w-full text-left px-3 py-2.5 hover:bg-accent transition ${isActive ? "bg-accent" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium truncate">{g.visitor_name}</p>
                      <span className="text-[10px] text-muted-foreground shrink-0">
                        {new Date(g.last_at).toLocaleDateString()}
                      </span>
                    </div>
                    {g.visitor_email && (
                      <p className="text-xs text-muted-foreground truncate">{g.visitor_email}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {g.messages.length} message{g.messages.length === 1 ? "" : "s"}
                    </p>
                  </button>
                </li>
              );
            })}
            {groups.length === 0 && (
              <li className="p-4 text-center text-xs text-muted-foreground">No matches</li>
            )}
          </ul>
        </div>

        {/* Detail — message thread */}
        <div className="p-4 max-h-[600px] overflow-y-auto">
          {!active ? (
            <p className="text-sm text-muted-foreground text-center py-12">Select a conversation</p>
          ) : (
            <div className="space-y-3">
              <div className="pb-3 border-b border-border">
                <h4 className="font-display text-base font-semibold">{active.visitor_name}</h4>
                {active.visitor_email && (
                  <p className="text-xs text-muted-foreground">{active.visitor_email}</p>
                )}
              </div>
              {[...active.messages].reverse().map((m) => (
                <div key={m.id} className="space-y-2 pb-3 border-b border-border last:border-0">
                  <div className="text-[10px] text-muted-foreground">
                    {new Date(m.created_at).toLocaleString()}
                  </div>
                  <div className="flex gap-2">
                    <User className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    <p className="text-sm flex-1">{m.question}</p>
                  </div>
                  <div className="flex gap-2">
                    <Bot className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <div className="text-sm flex-1 space-y-1">
                      <p className="whitespace-pre-wrap">{m.answer}</p>
                      {m.feedback && (
                        <Badge variant={m.feedback === "up" ? "secondary" : "destructive"} className="text-xs">
                          {m.feedback === "up" ? (
                            <><ThumbsUp className="h-3 w-3 mr-1" /> Visitor liked</>
                          ) : (
                            <><ThumbsDown className="h-3 w-3 mr-1" /> Visitor didn't like</>
                          )}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="ml-6">
                    <details className="group">
                      <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground flex items-center gap-1">
                        <StickyNote className="h-3 w-3" />
                        {m.owner_note ? "Note" : "Add note"}
                      </summary>
                      <div className="mt-2 space-y-2">
                        <Textarea
                          value={noteDrafts[m.id] ?? m.owner_note ?? ""}
                          onChange={(e) => setNoteDrafts((d) => ({ ...d, [m.id]: e.target.value }))}
                          rows={2}
                          placeholder="Private note for your team…"
                          className="text-xs"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => saveNote(m.id)}
                          disabled={(noteDrafts[m.id] ?? m.owner_note ?? "") === (m.owner_note ?? "")}
                        >
                          <Save className="h-3 w-3 mr-1" /> Save note
                        </Button>
                      </div>
                    </details>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}