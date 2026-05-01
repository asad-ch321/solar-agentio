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
  if (!allowed || allowed.length === 0) return true;
  if (!host) return false;
  return allowed.some((d) => {
    const norm = String(d).toLowerCase().trim().replace(/^www\./, "").replace(/^https?:\/\//, "");
    if (!norm) return false;
    return host === norm || host.endsWith("." + norm);
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { chatbot_id, name, email, phone, extras, unanswered_question, needs_followup, qualification_answers } =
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

    // Sanitise extras: object of string→string, max 20 keys, values truncated.
    let extrasClean: Record<string, string> = {};
    if (extras && typeof extras === "object" && !Array.isArray(extras)) {
      let count = 0;
      for (const [k, v] of Object.entries(extras as Record<string, unknown>)) {
        if (count >= 20) break;
        if (k === "name" || k === "email" || k === "phone") continue;
        if (typeof k !== "string" || k.length === 0 || k.length > 60) continue;
        if (typeof v !== "string") continue;
        const cleaned = v.trim().slice(0, 500);
        if (!cleaned) continue;
        extrasClean[k] = cleaned;
        count++;
      }
    }

    // Sanitise qualification answers: object of question→answer (max 10).
    let qualClean: Record<string, string> = {};
    if (qualification_answers && typeof qualification_answers === "object" && !Array.isArray(qualification_answers)) {
      let count = 0;
      for (const [k, v] of Object.entries(qualification_answers as Record<string, unknown>)) {
        if (count >= 10) break;
        if (typeof k !== "string" || k.length === 0 || k.length > 200) continue;
        if (typeof v !== "string") continue;
        const cleaned = v.trim().slice(0, 500);
        if (!cleaned) continue;
        qualClean[k] = cleaned;
        count++;
      }
    }

    // Simple lead score: 20 points per qualification answer (max 100),
    // +20 if a phone number was provided. Owners can sort/filter on this.
    let score = 0;
    score += Math.min(80, Object.keys(qualClean).length * 20);
    if (phoneClean) score += 20;
    if (score > 100) score = 100;

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Validate chatbot exists & is active
    const { data: bot, error: botErr } = await admin
      .from("chatbots")
      .select("id, is_active, allowed_domains")
      .eq("id", chatbot_id)
      .maybeSingle();

    if (botErr || !bot) return json({ error: "Chatbot not found" }, 404);
    if (!bot.is_active) return json({ error: "Chatbot is disabled" }, 403);

    // Domain whitelist enforcement
    const host = originHost(req);
    if (!isDomainAllowed(host, bot.allowed_domains as string[] | null)) {
      return json({ error: "This chatbot is not authorized for this domain." }, 403);
    }

    const unansweredClean =
      typeof unanswered_question === "string" && unanswered_question.trim().length > 0
        ? unanswered_question.trim().slice(0, 1000)
        : null;

    const cleanEmail = email.trim().toLowerCase();

    // Upsert behaviour: if a lead with same (chatbot_id, email) already exists,
    // update it (e.g. to flag follow-up); otherwise insert a new row.
    const { data: existing } = await admin
      .from("leads")
      .select("id, needs_followup, unanswered_question")
      .eq("chatbot_id", chatbot_id)
      .eq("email", cleanEmail)
      .maybeSingle();

    if (existing) {
      const update: Record<string, unknown> = {
        name: name.trim(),
      };
      if (phoneClean) update.phone = phoneClean;
      if (unansweredClean) update.unanswered_question = unansweredClean;
      if (needs_followup || unansweredClean) update.needs_followup = true;
      if (Object.keys(extrasClean).length > 0) update.extras = extrasClean;
      if (Object.keys(qualClean).length > 0) {
        update.qualification_answers = qualClean;
        update.score = score;
      }

      const { error: updErr } = await admin
        .from("leads")
        .update(update)
        .eq("id", existing.id);

      if (updErr) {
        console.error("lead update error", updErr);
        return json({ error: "Could not update lead" }, 500);
      }
      return json({ ok: true, updated: true });
    }

    const { error: insErr } = await admin.from("leads").insert({
      chatbot_id,
      name: name.trim(),
      email: cleanEmail,
      phone: phoneClean,
      extras: extrasClean,
      unanswered_question: unansweredClean,
      needs_followup: !!needs_followup || !!unansweredClean,
      status: "new",
      qualification_answers: qualClean,
      score,
    });

    if (insErr) {
      console.error("lead insert error", insErr);
      return json({ error: "Could not save lead" }, 500);
    }

    // TODO: Send email notification to chatbot owner when Lovable Emails is set up.
    // Subject: `New lead from ${bot.name}!` — include name, email, phone, question.
    console.log(`[lead] new lead for chatbot ${chatbot_id} (${cleanEmail}) — owner notification pending email setup`);

    return json({ ok: true, created: true });
  } catch (e) {
    console.error("lead fn error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});