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
    const { chatbot_id, question } = await req.json().catch(() => ({}));
    if (!chatbot_id || typeof chatbot_id !== "string") {
      return json({ error: "chatbot_id is required" }, 400);
    }
    if (!question || typeof question !== "string" || question.trim().length === 0) {
      return json({ error: "question is required" }, 400);
    }
    if (question.length > 1000) {
      return json({ error: "Question too long (max 1000 chars)" }, 400);
    }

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

    // 3. Build grounded prompt
    const systemPrompt = `You are "${bot.name}", a customer support assistant. You answer ONLY from the FAQ data below. If the answer is not contained in the FAQ data, you must respond exactly: "I'm sorry, I don't have information about that." Do not invent facts. Keep answers concise and friendly.

FAQ DATA:
"""
${bot.faq_data || "(no FAQ provided)"}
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
    const answer: string =
      aiData?.choices?.[0]?.message?.content?.trim() ||
      "I'm sorry, I don't have information about that.";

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

    return json({ answer });
  } catch (e) {
    console.error("chat fn error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});