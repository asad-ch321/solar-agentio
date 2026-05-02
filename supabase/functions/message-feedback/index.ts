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
    const { message_id, feedback } = await req.json().catch(() => ({}));
    if (!message_id || typeof message_id !== "string") return json({ error: "message_id required" }, 400);
    if (feedback !== "up" && feedback !== "down" && feedback !== null) {
      return json({ error: "feedback must be 'up', 'down' or null" }, 400);
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Update only the feedback column — nothing else.
    const { error } = await admin
      .from("messages")
      .update({ feedback })
      .eq("id", message_id);
    if (error) {
      console.error("feedback update error", error);
      return json({ error: "Could not save feedback" }, 500);
    }

    return json({ ok: true });
  } catch (e) {
    console.error("message-feedback fn error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});