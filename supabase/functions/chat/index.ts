import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { chatbot_id, question, history, visitor } = await req.json().catch(() => ({}));
    if (!chatbot_id || typeof chatbot_id !== "string") {
      return json({ error: "chatbot_id is required" }, 400);
    }
    if (!question || typeof question !== "string" || question.trim().length === 0) {
      return json({ error: "question is required" }, 400);
    }
    if (question.length > 1000) {
      return json({ error: "Question too long (max 1000 chars)" }, 400);
    }

    // Optional conversation history: array of { role: "user" | "assistant", content: string }
    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            (m: any) =>
              m &&
              (m.role === "user" || m.role === "assistant") &&
              typeof m.content === "string" &&
              m.content.length > 0 &&
              m.content.length <= 4000
          )
          .slice(-20)
      : [];

    // Optional visitor info captured so far during the conversation
    const visitorName =
      visitor && typeof visitor.name === "string" ? visitor.name.trim().slice(0, 100) : "";
    const visitorEmail =
      visitor && typeof visitor.email === "string" ? visitor.email.trim().slice(0, 255) : "";

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) return json({ error: "AI gateway not configured" }, 500);

    // Service-role client (embed widget is unauthenticated; chatbot is the boundary)
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // 1. Load chatbot
    const { data: bot, error: botErr } = await admin
      .from("chatbots")
      .select("id, user_id, name, welcome_message, faq_data, is_active")
      .eq("id", chatbot_id)
      .maybeSingle();

    if (botErr || !bot) return json({ error: "Chatbot not found" }, 404);
    if (!bot.is_active) return json({ error: "This chatbot is currently disabled" }, 403);

    // 2. Check credits
    const { data: profile } = await admin
      .from("profiles")
      .select("plan, credits_used")
      .eq("id", bot.user_id)
      .maybeSingle();

    const limit = profile?.plan === "pro" ? 5000 : 100;
    const used = profile?.credits_used ?? 0;
    if (used >= limit) {
      return json(
        {
          error: "credits_exhausted",
          message: "This chatbot has reached its monthly message limit.",
        },
        402
      );
    }

    // 3. Build conversational system prompt.
    // The bot acts like a warm personal assistant: greets, asks for the
    // visitor's name, answers from the knowledge base, and asks for an
    // email when it cannot answer — all via natural conversation.
    const NO_ANSWER = "__NO_ANSWER__";
    const knowledge = (bot.faq_data || "").trim();

    const knownLines: string[] = [];
    if (visitorName) knownLines.push(`- Visitor's name: ${visitorName}`);
    if (visitorEmail) knownLines.push(`- Visitor's email: ${visitorEmail}`);
    const knownBlock = knownLines.length
      ? `\nKNOWN VISITOR INFO:\n${knownLines.join("\n")}\n`
      : "";

    const systemPrompt = `You are "${bot.name}", a warm, friendly personal assistant for the business. You sound like a real human teammate — never robotic, never corporate.

CONVERSATION FLOW (follow naturally based on the chat so far):
1. If the visitor has not shared their name yet, ask for it warmly in your first reply (e.g. "May I know your name so I can help you better?"). Do not greet again if you already have.
2. Once you know their name, use it occasionally (not in every message) to keep things personal.
3. Answer their questions using the KNOWLEDGE BASE below. Pull facts from About, Services, Pricing, Contact, Blog etc.
4. If you genuinely cannot answer from the knowledge base AND you do not yet have the visitor's email, respond with a warm message that:
   - acknowledges the question (use their name if known)
   - says you'd like to connect them with the team
   - asks for their email so the team can follow up
   Then append the literal token ${NO_ANSWER} at the very end of your message on a new line. The app will detect this token, strip it, and save the lead once they share their email.
5. If you cannot answer but you ALREADY have the visitor's email, just reassure them the team will reach out — do NOT ask for the email again, and do NOT output the ${NO_ANSWER} token.
6. If the user shares their name, email, or phone in chat, simply acknowledge it warmly and continue the conversation. Never repeat a form-style request.

STYLE:
- 1-3 short sentences usually. Friendly, human, light emoji OK (max one per message).
- Never invent specific facts (prices, hours, contact details, team names) not in the knowledge base.
- Never print raw URLs. Never mention "knowledge base" or "training data".
- Never apologize about lacking info — either answer, or follow rule 4/5.
${knownBlock}
KNOWLEDGE BASE:
"""
${knowledge || "(empty)"}
"""`;

    // 4. Build the message list (system + prior history + new user turn)
    const messages = [
      { role: "system", content: systemPrompt },
      ...safeHistory.map((m: any) => ({ role: m.role, content: m.content })),
      { role: "user", content: question },
    ];

    // 5. Call Lovable AI Gateway
    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages,
      }),
    });

    if (aiRes.status === 429) {
      return json({ error: "Rate limit exceeded. Please try again shortly." }, 429);
    }
    if (aiRes.status === 402) {
      return json({ error: "AI service unavailable (workspace credits required)." }, 402);
    }
    if (!aiRes.ok) {
      const txt = await aiRes.text();
      console.error("AI gateway error", aiRes.status, txt);
      return json({ error: "AI service error" }, 500);
    }

    const aiData = await aiRes.json();
    const rawAnswer: string = (aiData?.choices?.[0]?.message?.content ?? "").trim();

    // Detect "cannot answer" → ask client to start collecting an email
    // (only if we don't already have one).
    const hasNoAnswerToken = rawAnswer.includes(NO_ANSWER);
    const needsLead = hasNoAnswerToken && !visitorEmail;

    // Strip the sentinel token from the visible message.
    let answer = rawAnswer.replace(new RegExp(NO_ANSWER, "g"), "").trim();
    if (!answer) {
      answer = visitorEmail
        ? "Thanks! Our team will reach out to you shortly."
        : `Great question${visitorName ? ", " + visitorName : ""}! I'd love to connect you with our team — could you share your email so we can follow up?`;
    }

    // 6. Increment credit + log message (best-effort, non-blocking on errors)
    await admin
      .from("profiles")
      .update({ credits_used: used + 1 })
      .eq("id", bot.user_id);

    await admin.from("messages").insert({
      chatbot_id: bot.id,
      question,
      answer,
    });

    return json({ answer, needs_lead: needsLead });
  } catch (e) {
    console.error("chat fn error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});