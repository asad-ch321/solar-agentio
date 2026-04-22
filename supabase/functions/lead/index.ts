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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { chatbot_id, name, email, phone, unanswered_question, needs_followup } =
      await req.json().catch(() => ({}));

    if (!chatbot_id || typeof chatbot_id !== "string") {
      return json({ error: "chatbot_id is required" }, 400);
    }
    if (!name || typeof name !== "string" || name.trim().length === 0 || name.length > 100) {
      return json({ error: "Valid name is required (max 100 chars)" }, 400);
    }
    if (!email || typeof email !== "string" || !EMAIL_RE.test(email) || email.length > 255) {
      return json({ error: "Valid email is required" }, 400);
    }
    let phoneClean: string | null = null;
    if (phone !== undefined && phone !== null && phone !== "") {
      if (typeof phone !== "string" || phone.length > 30) {
        return json({ error: "Invalid phone (max 30 chars)" }, 400);
      }
      phoneClean = phone.trim();
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Validate chatbot exists & is active
    const { data: bot, error: botErr } = await admin
      .from("chatbots")
      .select("id, is_active")
      .eq("id", chatbot_id)
      .maybeSingle();

    if (botErr || !bot) return json({ error: "Chatbot not found" }, 404);
    if (!bot.is_active) return json({ error: "Chatbot is disabled" }, 403);

    const unansweredClean =
      typeof unanswered_question === "string" && unanswered_question.trim().length > 0
        ? unanswered_question.trim().slice(0, 1000)
        : null;

    const { error: insErr } = await admin.from("leads").insert({
      chatbot_id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phoneClean,
      unanswered_question: unansweredClean,
      needs_followup: !!needs_followup || !!unansweredClean,
      status: "new",
    });

    if (insErr) {
      console.error("lead insert error", insErr);
      return json({ error: "Could not save lead" }, 500);
    }

    return json({ ok: true });
  } catch (e) {
    console.error("lead fn error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});