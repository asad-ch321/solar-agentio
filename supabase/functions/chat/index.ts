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

// ---------- Security helpers ----------
function originHost(req: Request): string | null {
  const o = req.headers.get("origin") || req.headers.get("referer");
  if (!o) return null;
  try {
    return new URL(o).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function isDomainAllowed(host: string | null, allowed: string[] | null | undefined): boolean {
  // Empty / missing list = allow all (backward compatible)
  if (!allowed || allowed.length === 0) return true;
  if (!host) return false;
  return allowed.some((d) => {
    const norm = String(d).toLowerCase().trim().replace(/^www\./, "").replace(/^https?:\/\//, "");
    if (!norm) return false;
    // exact match or subdomain match
    return host === norm || host.endsWith("." + norm);
  });
}

async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(ip);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function clientIp(req: Request): string {
  const xf = req.headers.get("x-forwarded-for");
  if (xf) return xf.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

// Soft per-IP rate limit (DB-backed). Returns true if blocked.
async function isRateLimited(
  admin: ReturnType<typeof createClient>,
  chatbotId: string,
  ip: string,
  limitPerMinute = 30,
): Promise<boolean> {
  try {
    const ipHash = await hashIp(ip);
    const now = new Date();
    const bucket = new Date(Date.UTC(
      now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(),
      now.getUTCHours(), now.getUTCMinutes(), 0, 0,
    )).toISOString();

    const { data: existing } = await admin
      .from("rate_limits")
      .select("id, request_count")
      .eq("chatbot_id", chatbotId)
      .eq("ip_hash", ipHash)
      .eq("bucket_start", bucket)
      .maybeSingle();

    if (existing) {
      if ((existing.request_count ?? 0) >= limitPerMinute) return true;
      await admin
        .from("rate_limits")
        .update({ request_count: (existing.request_count ?? 0) + 1 })
        .eq("id", existing.id);
      return false;
    }

    await admin.from("rate_limits").insert({
      chatbot_id: chatbotId,
      ip_hash: ipHash,
      bucket_start: bucket,
      request_count: 1,
    });
    return false;
  } catch (e) {
    // Fail open — never block a legit user because the rate limiter itself failed.
    console.error("rate limit check failed", e);
    return false;
  }
}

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
    const visitorId =
      visitor && typeof visitor.id === "string"
        ? visitor.id.trim().slice(0, 100)
        : (visitorEmail || "");

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    // AI provider, in order of preference:
    //  1. Vercel AI Gateway (AI_GATEWAY_API_KEY) — DeepSeek by default. OpenAI-compatible.
    //  2. GEMINI_API_KEY (direct Google AI Studio) — self-hosting fallback.
    //  3. LOVABLE_API_KEY (Lovable AI Gateway) — legacy Lovable Cloud.
    const AI_GATEWAY_API_KEY = Deno.env.get("AI_GATEWAY_API_KEY");
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    let AI_URL: string;
    let AI_KEY: string;
    let AI_MODEL: string;
    if (AI_GATEWAY_API_KEY) {
      AI_URL = "https://ai-gateway.vercel.sh/v1/chat/completions";
      AI_KEY = AI_GATEWAY_API_KEY;
      AI_MODEL = Deno.env.get("AI_MODEL") || "deepseek/deepseek-v4-flash";
    } else if (GEMINI_API_KEY) {
      AI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
      AI_KEY = GEMINI_API_KEY;
      AI_MODEL = Deno.env.get("AI_MODEL") || "gemini-2.5-flash-lite";
    } else if (LOVABLE_API_KEY) {
      AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
      AI_KEY = LOVABLE_API_KEY;
      AI_MODEL = Deno.env.get("AI_MODEL") || "google/gemini-2.5-flash-lite";
    } else {
      return json({ error: "No AI key configured (set AI_GATEWAY_API_KEY)" }, 500);
    }

    // Service-role client (embed widget is unauthenticated; chatbot is the boundary)
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // 1. Load chatbot
    const { data: bot, error: botErr } = await admin
      .from("chatbots")
      .select("id, user_id, name, welcome_message, faq_data, is_active, credits_used, credits_reset_at, allowed_domains, qa_pairs, system_prompt, persona")
      .eq("id", chatbot_id)
      .maybeSingle();

    if (botErr || !bot) return json({ error: "Chatbot not found" }, 404);
    if (!bot.is_active) return json({ error: "This chatbot is currently disabled" }, 403);

    // 1b. Domain whitelist enforcement (prevents embed theft on unauthorized sites).
    const host = originHost(req);
    if (!isDomainAllowed(host, bot.allowed_domains as string[] | null)) {
      return json({ error: "This chatbot is not authorized for this domain." }, 403);
    }

    // 1c. Per-IP soft rate limit (best-effort, fails open).
    const ip = clientIp(req);
    if (await isRateLimited(admin, bot.id, ip, 30)) {
      return json({ error: "Too many requests. Please slow down." }, 429);
    }

    // 2. Check credits — per-chatbot quota tied to the owner's plan.
    const { data: profile } = await admin
      .from("profiles")
      .select("plan")
      .eq("id", bot.user_id)
      .maybeSingle();

    const PLAN_CREDITS: Record<string, number> = {
      free: 500,
      pro: 3000,
      business: 5000,
    };
    // Effective plan: only honor paid plan if there is a still-valid subscription
    // (active/trialing OR canceled-but-still-in-period). Otherwise fall back to free.
    let effectivePlan = profile?.plan ?? "free";
    if (effectivePlan !== "free") {
      const { data: sub } = await admin
        .from("subscriptions")
        .select("status, current_period_end")
        .eq("user_id", bot.user_id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const stillValid = sub && (
        (["active", "trialing", "past_due"].includes(sub.status as string) &&
          (!sub.current_period_end || new Date(sub.current_period_end as string) > new Date())) ||
        (sub.status === "canceled" && sub.current_period_end && new Date(sub.current_period_end as string) > new Date())
      );
      if (!stillValid) effectivePlan = "free";
    }
    const limit = PLAN_CREDITS[effectivePlan] ?? PLAN_CREDITS.free;

    // Auto-reset at the start of each calendar month.
    let used = bot.credits_used ?? 0;
    const resetAt = bot.credits_reset_at ? new Date(bot.credits_reset_at) : null;
    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    if (!resetAt || resetAt < monthStart) {
      used = 0;
      await admin
        .from("chatbots")
        .update({ credits_used: 0, credits_reset_at: monthStart.toISOString() })
        .eq("id", bot.id);
    }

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
    const SUGGESTIONS_TAG = "SUGGESTIONS:";
    const SOURCES_TAG = "SOURCES:";

    // Pull file-upload knowledge sources (PDF/DOCX/TXT) added by the owner.
    const { data: sources } = await admin
      .from("knowledge_sources")
      .select("file_name, extracted_text")
      .eq("chatbot_id", bot.id)
      .eq("status", "ready");

    const fileKnowledge = (sources || [])
      .map((s: { file_name: string; extracted_text: string }) =>
        `--- FILE: ${s.file_name} ---\n${(s.extracted_text || "").trim()}`
      )
      .filter((s: string) => s.length > 0)
      .join("\n\n");

    const websiteKnowledge = (bot.faq_data || "").trim();

    // Owner-curated Q&A pairs — bot should match these answers as closely as possible.
    const qaPairsRaw = Array.isArray((bot as any).qa_pairs) ? (bot as any).qa_pairs : [];
    const qaBlock = qaPairsRaw
      .map((p: { question?: string; answer?: string }) => {
        const q = (p?.question || "").trim();
        const a = (p?.answer || "").trim();
        if (!q || !a) return "";
        return `Q: ${q}\nA: ${a}`;
      })
      .filter((s: string) => s.length > 0)
      .join("\n\n");

    // Build a labeled source catalog so the AI can cite the exact source(s) it used.
    const sourceCatalog: string[] = [];
    if (qaBlock) sourceCatalog.push("Owner Q&A");
    if (websiteKnowledge) sourceCatalog.push("Website");
    (sources || []).forEach((s: any) => {
      if ((s.extracted_text || "").trim()) sourceCatalog.push(s.file_name);
    });

    const qaSection = qaBlock
      ? `OWNER-CURATED Q&A (PRIORITIZE THESE EXACT ANSWERS WHEN A QUESTION CLOSELY MATCHES):\n${qaBlock}\n\n`
      : "";

    const knowledge = [qaSection ? qaSection.trim() : "", websiteKnowledge, fileKnowledge]
      .filter(Boolean)
      .join("\n\n");

    // Persona templates — solar-specific defaults that shape tone & focus.
    const PERSONA_PROMPTS: Record<string, string> = {
      residential_solar:
        "You specialize in helping homeowners. Focus on monthly electricity bill savings, ROI/payback, rooftop suitability, net-metering, and financing options. Be friendly and use simple, non-technical language.",
      commercial_solar:
        "You specialize in commercial & industrial solar. Focus on capex vs opex, kW system sizing for businesses, tax benefits, depreciation, PPA options, and ROI for businesses. Be professional and consultative.",
      support:
        "You specialize in post-installation support. Focus on system performance, warranty claims, maintenance schedules, monitoring app help, and troubleshooting. Be patient, reassuring, and detail-oriented.",
      custom: "",
    };
    const personaKey = ((bot as any).persona as string) || "residential_solar";
    const personaInstruction = PERSONA_PROMPTS[personaKey] ?? PERSONA_PROMPTS.residential_solar;
    const ownerSystemPrompt = ((bot as any).system_prompt as string || "").trim();
    const personaSection = personaInstruction
      ? `\nPERSONA: ${personaInstruction}\n`
      : "";
    const ownerSection = ownerSystemPrompt
      ? `\nADDITIONAL OWNER INSTRUCTIONS:\n${ownerSystemPrompt}\n`
      : "";

    const knownLines: string[] = [];
    if (visitorName) knownLines.push(`- Visitor's name: ${visitorName}`);
    if (visitorEmail) knownLines.push(`- Visitor's email: ${visitorEmail}`);
    const knownBlock = knownLines.length
      ? `\nKNOWN VISITOR INFO:\n${knownLines.join("\n")}\n`
      : "";

    const systemPrompt = `You are "${bot.name}", a warm, friendly personal assistant for a solar energy business. You sound like a real human teammate — never robotic, never corporate.
${personaSection}${ownerSection}

The visitor has ALREADY shared their contact info, so do NOT ask for name, email, or phone again.
${knownBlock}
CONVERSATION RULES:
1. Answer questions using the KNOWLEDGE BASE below. Pull facts from About, Services, Pricing, Contact, Blog, etc., and synthesize across pages when needed.
2. Use the visitor's first name occasionally (not every message) to keep things personal.
3. If you genuinely cannot answer from the knowledge base, respond warmly using this exact pattern:
   "That's a great question${visitorName ? ", " + visitorName : ""}! I don't have that information right now, but one of our team members will contact you shortly at ${visitorEmail || "your email"}. Is there anything else I can help you with? 😊"
   Then append the literal token ${NO_ANSWER} on a new line at the very end. The app will strip the token and flag the lead for follow-up.
4. NEVER say things like "I don't know", "I'm sorry", or "I don't have information" coldly. Always reassure the visitor a team member will follow up.

STYLE:
- 1-3 short sentences usually. Friendly, human, light emoji OK (max one per message).
- Never invent specific facts (prices, hours, contact details, team names) not in the knowledge base.
- Never print raw URLs. Never mention "knowledge base" or "training data".

AFTER YOUR ANSWER:
On a brand-new final line, append exactly: ${SUGGESTIONS_TAG} ["q1","q2","q3"]
- Replace q1/q2/q3 with 2-3 short, natural follow-up questions the visitor would likely ask NEXT, written from the visitor's perspective (first person, e.g. "How much can I save?", "Do you offer financing?").
- Each must be ≤ 60 characters, distinct, relevant to the conversation, and answerable from the knowledge base when possible.
- It MUST be valid JSON array of strings on one line. No commentary.
- If you used ${NO_ANSWER}, still include this tag with helpful next questions.

THEN on the very next line, append exactly: ${SOURCES_TAG} ["src1","src2"]
- Pick 1-3 source titles you actually used from this list: ${JSON.stringify(sourceCatalog)}.
- If you did not use any source (greeting, ${NO_ANSWER}, or chitchat), use an empty array: ${SOURCES_TAG} []
- Use exact titles from the list. JSON array of strings, one line, no commentary.

KNOWLEDGE BASE:
"""
${knowledge || "(empty)"}
"""`;

    // 4. Build OpenAI-compatible messages for Lovable AI Gateway.
    const aiMessages = [
      { role: "system", content: systemPrompt },
      ...safeHistory.map((m: any) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      })),
      { role: "user", content: question },
    ];

    // 5. Call AI provider (Gemini direct or Lovable AI Gateway).
    const aiRes = await fetch(AI_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${AI_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: AI_MODEL,
        messages: aiMessages,
        temperature: 0.7,
        max_tokens: 512,
      }),
    });

    if (aiRes.status === 429) {
      return json({ error: "Rate limit exceeded. Please try again shortly." }, 429);
    }
    if (aiRes.status === 402) {
      return json({ error: "AI credits exhausted." }, 402);
    }
    if (!aiRes.ok) {
      const txt = await aiRes.text();
      console.error("AI provider error", aiRes.status, txt);
      return json({ error: "AI service error" }, 500);
    }

    const aiData = await aiRes.json();
    const rawAnswer: string = (aiData?.choices?.[0]?.message?.content ?? "").trim();

    // Detect "cannot answer" → flag this conversation for team follow-up.
    const hasNoAnswerToken = rawAnswer.includes(NO_ANSWER);

    // Extract suggested follow-ups (if present) and strip from visible answer.
    let suggestions: string[] = [];
    let cleaned = rawAnswer;
    let citedSources: string[] = [];
    const srcIdx = cleaned.lastIndexOf(SOURCES_TAG);
    if (srcIdx !== -1) {
      const tail = cleaned.slice(srcIdx + SOURCES_TAG.length).trim();
      cleaned = cleaned.slice(0, srcIdx).trim();
      try {
        const parsed = JSON.parse(tail);
        if (Array.isArray(parsed)) {
          citedSources = parsed
            .filter((s) => typeof s === "string")
            .map((s) => s.trim().slice(0, 120))
            .filter((s) => s.length > 0 && sourceCatalog.includes(s))
            .slice(0, 3);
        }
      } catch { /* ignore */ }
    }
    const sIdx = cleaned.lastIndexOf(SUGGESTIONS_TAG);
    if (sIdx !== -1) {
      const tail = cleaned.slice(sIdx + SUGGESTIONS_TAG.length).trim();
      cleaned = cleaned.slice(0, sIdx).trim();
      try {
        const parsed = JSON.parse(tail);
        if (Array.isArray(parsed)) {
          suggestions = parsed
            .filter((s) => typeof s === "string")
            .map((s) => s.trim().slice(0, 80))
            .filter((s) => s.length > 0)
            .slice(0, 3);
        }
      } catch { /* ignore malformed JSON */ }
    }
    // Strip the sentinel token from the visible message.
    let answer = cleaned.replace(new RegExp(NO_ANSWER, "g"), "").trim();
    if (!answer) {
      answer = `That's a great question${visitorName ? ", " + visitorName : ""}! I don't have that information right now, but one of our team members will contact you shortly${visitorEmail ? " at " + visitorEmail : ""}. Is there anything else I can help you with? 😊`;
    }

    // 6. Increment per-chatbot credit + log message (best-effort).
    const newUsed = used + 1;
    await admin
      .from("chatbots")
      .update({ credits_used: newUsed })
      .eq("id", bot.id);

    const { data: insertedMsg } = await admin
      .from("messages")
      .insert({
        chatbot_id: bot.id,
        question,
        answer,
        visitor_id: visitorId || null,
        visitor_name: visitorName || null,
        visitor_email: visitorEmail || null,
      })
      .select("id")
      .single();

    const pct = newUsed / limit;
    return json({
      answer,
      suggestions,
      sources: citedSources,
      message_id: insertedMsg?.id ?? null,
      needs_followup: hasNoAnswerToken,
      credits_used: newUsed,
      credits_limit: limit,
      credits_warning: pct >= 0.8 && pct < 1 ? "approaching_limit" : null,
    });
  } catch (e) {
    console.error("chat fn error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});