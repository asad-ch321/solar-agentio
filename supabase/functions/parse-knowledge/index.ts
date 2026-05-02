import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { extractText, getDocumentProxy } from "https://esm.sh/unpdf@0.12.1";
import mammoth from "https://esm.sh/mammoth@1.8.0";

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

const MAX_TEXT_LEN = 200_000; // ~200KB extracted text per file

async function parsePdf(bytes: Uint8Array): Promise<string> {
  const pdf = await getDocumentProxy(bytes);
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join("\n") : String(text || "");
}

async function parseDocx(bytes: Uint8Array): Promise<string> {
  // mammoth expects a Node-style buffer; ArrayBuffer works in Deno via esm.sh shim
  const result = await mammoth.extractRawText({ arrayBuffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer });
  return String(result?.value || "");
}

async function parseTxt(bytes: Uint8Array): Promise<string> {
  return new TextDecoder("utf-8").decode(bytes);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Auth: must be a logged-in user (the chatbot owner).
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const userClient = createClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData } = await userClient.auth.getUser();
    const user = userData?.user;
    if (!user) return json({ error: "Unauthorized" }, 401);

    const { source_id } = await req.json().catch(() => ({}));
    if (!source_id || typeof source_id !== "string") {
      return json({ error: "source_id required" }, 400);
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Load source row & verify ownership
    const { data: src, error: srcErr } = await admin
      .from("knowledge_sources")
      .select("id, user_id, chatbot_id, file_name, mime_type, storage_path, status")
      .eq("id", source_id)
      .maybeSingle();
    if (srcErr || !src) return json({ error: "Source not found" }, 404);
    if (src.user_id !== user.id) return json({ error: "Forbidden" }, 403);

    // Mark processing
    await admin
      .from("knowledge_sources")
      .update({ status: "processing", error_message: null })
      .eq("id", source_id);

    // Download file from storage
    const { data: fileData, error: dlErr } = await admin
      .storage
      .from("chatbot-assets")
      .download(src.storage_path);
    if (dlErr || !fileData) {
      await admin
        .from("knowledge_sources")
        .update({ status: "failed", error_message: "Could not download file from storage" })
        .eq("id", source_id);
      return json({ error: "Download failed" }, 500);
    }

    const bytes = new Uint8Array(await fileData.arrayBuffer());

    // Parse by mime / extension
    const name = (src.file_name || "").toLowerCase();
    const mime = (src.mime_type || "").toLowerCase();
    let extracted = "";
    try {
      if (mime.includes("pdf") || name.endsWith(".pdf")) {
        extracted = await parsePdf(bytes);
      } else if (
        mime.includes("officedocument.wordprocessingml") ||
        name.endsWith(".docx")
      ) {
        extracted = await parseDocx(bytes);
      } else if (mime.startsWith("text/") || name.endsWith(".txt") || name.endsWith(".md")) {
        extracted = await parseTxt(bytes);
      } else {
        await admin
          .from("knowledge_sources")
          .update({ status: "failed", error_message: "Unsupported file type. Use PDF, DOCX, TXT or MD." })
          .eq("id", source_id);
        return json({ error: "Unsupported file type" }, 400);
      }
    } catch (e) {
      console.error("parse error", e);
      await admin
        .from("knowledge_sources")
        .update({ status: "failed", error_message: e instanceof Error ? e.message : "Parse failed" })
        .eq("id", source_id);
      return json({ error: "Parse failed" }, 500);
    }

    // Normalize whitespace, cap length
    extracted = extracted.replace(/\u0000/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    if (extracted.length > MAX_TEXT_LEN) extracted = extracted.slice(0, MAX_TEXT_LEN);

    if (!extracted) {
      await admin
        .from("knowledge_sources")
        .update({ status: "failed", error_message: "No readable text found in file" })
        .eq("id", source_id);
      return json({ error: "No readable text" }, 422);
    }

    await admin
      .from("knowledge_sources")
      .update({ extracted_text: extracted, status: "ready", error_message: null })
      .eq("id", source_id);

    return json({ ok: true, length: extracted.length });
  } catch (e) {
    console.error("parse-knowledge fn error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});