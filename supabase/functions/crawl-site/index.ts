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

function normalizeUrl(input: string): string | null {
  let u = input.trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try {
    const parsed = new URL(u);
    if (!["http:", "https:"].includes(parsed.protocol)) return null;
    // Block private/loopback hosts
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^0\./.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractText(html: string): string {
  // Remove script/style/noscript blocks
  let s = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  // Convert block-level tags to newlines for readability
  s = s.replace(/<\/(p|div|section|article|li|h[1-6]|tr|br)>/gi, "\n");
  s = s.replace(/<br\s*\/?>(?=)/gi, "\n");

  // Strip remaining tags
  s = s.replace(/<[^>]+>/g, " ");

  // Decode common HTML entities
  s = s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'");

  // Collapse whitespace
  s = s.replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n\n").replace(/^\s+|\s+$/g, "");
  return s;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const url = normalizeUrl(String(body?.url ?? ""));
    if (!url) return json({ error: "Please provide a valid public website URL." }, 400);

    // Timeout the fetch so we never hang
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);

    let res: Response;
    try {
      res = await fetch(url, {
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; ChatbotCrawler/1.0)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
    } catch (e) {
      clearTimeout(timeout);
      const msg = e instanceof Error ? e.message : "Fetch failed";
      return json(
        { error: `Could not reach the website. ${msg.includes("abort") ? "Request timed out." : "It may be blocking automated requests."}` },
        502,
      );
    }
    clearTimeout(timeout);

    if (!res.ok) {
      return json(
        { error: `Website returned status ${res.status}. It may be blocking crawlers or requires login.` },
        502,
      );
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain") && !contentType.includes("xml")) {
      return json({ error: `Unsupported content type: ${contentType || "unknown"}.` }, 400);
    }

    // Limit body size (~2MB) to avoid huge pages
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 2_000_000) {
      return json({ error: "Page is too large to crawl (over 2MB)." }, 413);
    }
    const html = new TextDecoder("utf-8", { fatal: false }).decode(buf);

    const text = extractText(html);
    if (text.length < 40) {
      return json(
        { error: "Could not extract meaningful content. The site may render with JavaScript or block crawlers." },
        422,
      );
    }

    // Cap final text to keep prompts manageable
    const MAX = 50_000;
    const truncated = text.length > MAX ? text.slice(0, MAX) : text;

    return json({ text: truncated, length: truncated.length, source_url: url });
  } catch (e) {
    console.error("crawl-site error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});