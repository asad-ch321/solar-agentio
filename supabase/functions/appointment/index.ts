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
    const { chatbot_id, name, email, phone, requested_at, notes } =
      await req.json().catch(() => ({}));

    if (!chatbot_id || typeof chatbot_id !== "string") return json({ error: "chatbot_id required" }, 400);
    if (!name || typeof name !== "string" || name.trim().length === 0 || name.length > 100) {
      return json({ error: "Valid name required" }, 400);
    }
    if (!email || typeof email !== "string" || !EMAIL_RE.test(email) || email.length > 255) {
      return json({ error: "Valid email required" }, 400);
    }
    if (!requested_at || typeof requested_at !== "string") {
      return json({ error: "requested_at required" }, 400);
    }
    const requestedDate = new Date(requested_at);
    if (isNaN(requestedDate.getTime()) || requestedDate < new Date(Date.now() - 60_000)) {
      return json({ error: "requested_at must be a valid future date" }, 400);
    }
    let phoneClean: string | null = null;
    if (phone && typeof phone === "string" && phone.length <= 30) phoneClean = phone.trim();
    const notesClean =
      notes && typeof notes === "string" ? notes.trim().slice(0, 500) : null;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: bot } = await admin
      .from("chatbots")
      .select("id, user_id, is_active, allowed_domains, booking_enabled")
      .eq("id", chatbot_id)
      .maybeSingle();
    if (!bot || !bot.is_active) return json({ error: "Chatbot not found" }, 404);
    if (!bot.booking_enabled) return json({ error: "Booking is disabled for this chatbot" }, 403);

    const host = originHost(req);
    if (!isDomainAllowed(host, bot.allowed_domains as string[] | null)) {
      return json({ error: "Not authorized for this domain" }, 403);
    }

    // Owner must be on Pro plan to receive bookings.
    const { data: profile } = await admin
      .from("profiles")
      .select("plan")
      .eq("id", bot.user_id)
      .maybeSingle();
    if (profile?.plan !== "pro") {
      return json({ error: "Booking is a Pro feature for this account" }, 403);
    }

    const { error: insErr } = await admin.from("appointments").insert({
      chatbot_id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phoneClean,
      requested_at: requestedDate.toISOString(),
      notes: notesClean,
      status: "pending",
    });
    if (insErr) {
      console.error("appointment insert error", insErr);
      return json({ error: "Could not save appointment" }, 500);
    }

    return json({ ok: true });
  } catch (e) {
    console.error("appointment fn error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});