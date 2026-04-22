import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const url = new URL(req.url);
  const chatbot_id = url.searchParams.get("id");
  if (!chatbot_id) {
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
    .select("id, user_id, name, welcome_message, is_active, appearance")
    .eq("id", chatbot_id)
    .maybeSingle();

  if (error || !data || !data.is_active) {
    return new Response(JSON.stringify({ error: "not found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Pull the owner's business_name so the widget can greet "Welcome to {biz}!"
  let business_name: string | null = null;
  const { data: profile } = await admin
    .from("profiles")
    .select("business_name")
    .eq("id", data.user_id)
    .maybeSingle();
  if (profile?.business_name) business_name = profile.business_name;

  const { user_id: _ignore, ...publicBot } = data;
  return new Response(JSON.stringify({ ...publicBot, business_name }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});