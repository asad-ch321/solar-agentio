import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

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

  const url = new URL(req.url);
  const chatbot_id = url.searchParams.get("id");
  if (!chatbot_id || typeof chatbot_id !== "string" || chatbot_id.length > 100) {
    return new Response(JSON.stringify({ error: "id required" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const { data, error } = await admin
    .from("chatbots")
    .select("id, user_id, name, welcome_message, is_active, appearance, lead_fields, allowed_domains, qualification_questions, booking_enabled, persona")
    .eq("id", chatbot_id)
    .maybeSingle();

  if (error || !data || !data.is_active) {
    return new Response(JSON.stringify({ error: "not found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Domain whitelist — refuse to leak config on unauthorized sites.
  const host = originHost(req);
  if (!isDomainAllowed(host, data.allowed_domains as string[] | null)) {
    return new Response(JSON.stringify({ error: "not authorized for this domain" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Pull the owner's business_name + plan so the widget can greet warmly
  // and decide whether to render the "Powered by" badge.
  let business_name: string | null = null;
  let plan = "free";
  const { data: profile } = await admin
    .from("profiles")
    .select("business_name, plan")
    .eq("id", data.user_id)
    .maybeSingle();
  if (profile?.business_name) business_name = profile.business_name;
  if (profile?.plan) plan = profile.plan;

  // Strip private fields before returning to the public widget.
  const { user_id: _ignore, allowed_domains: _ad, ...publicBot } = data as Record<string, unknown>;
  return new Response(
    JSON.stringify({ ...publicBot, business_name, plan }),
    {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
});