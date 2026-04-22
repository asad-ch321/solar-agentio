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

    // 3. Build grounded prompt — semantic understanding, not keyword match.
    // The model decides whether the knowledge base contains enough to answer.
    // If not, it must reply with the literal sentinel `__NO_ANSWER__` so we can
    // trigger the lead-capture flow on the client.
    const NO_ANSWER = "__NO_ANSWER__";
    const knowledge = (bot.faq_data || "").trim();
    const systemPrompt = `You are "${bot.name}", a friendly and knowledgeable customer support assistant for a business.

You have a KNOWLEDGE BASE (below) extracted from MULTIPLE pages of the company's website. Each page is delimited by a line that starts with "--- PAGE: <url> ---". Use SEMANTIC understanding across ALL pages — synthesize information from About, Services, Pricing, Contact, Blog, etc. to answer paraphrased and related questions.

RULES:
1. Search the entire knowledge base across all pages before deciding you cannot answer. Combine facts from different pages when helpful (e.g. team info from About + service info from Services).
2. Answer specific questions like "what services do you offer", "pricing", "recent projects", "who is on the team", "how do I contact you" by pulling the relevant content from the matching page section.
3. Keep answers concise, warm, and conversational (2-5 sentences usually). You may cite the page topic informally ("On our pricing page…") but do NOT print raw URLs.
4. Never invent specific facts (prices, hours, policies, contact details, names) that are not present in the knowledge base.
5. If the question is clearly outside the company's domain OR the knowledge base genuinely contains nothing related, respond with EXACTLY this token and nothing else: ${NO_ANSWER}
6. Do NOT apologize about lacking information — either answer, or output the ${NO_ANSWER} token. The app will handle the rest.

KNOWLEDGE BASE:
"""
${knowledge || "(empty)"}
"""`;

    // 4. Call Lovable AI Gateway
    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: question },
        ],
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

    // Detect "cannot answer" → trigger lead capture on client.
    const cannotAnswer =
      !rawAnswer ||
      rawAnswer.includes(NO_ANSWER) ||
      /^i(?:'m| am)?\s+sorry,?\s+i\s+don'?t\s+have/i.test(rawAnswer);

    const answer = cannotAnswer
      ? "I'd love to help you better! Let me connect you with our team."
      : rawAnswer;

    // 5. Increment credit + log message (best-effort, non-blocking on errors)
    await admin
      .from("profiles")
      .update({ credits_used: used + 1 })
      .eq("id", bot.user_id);

    await admin.from("messages").insert({
      chatbot_id: bot.id,
      question,
      answer,
    });

    return json({ answer, needs_lead: cannotAnswer });
  } catch (e) {
    console.error("chat fn error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});