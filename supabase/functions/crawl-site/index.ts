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

// Extract all internal links from HTML, resolved against the base URL.
function extractInternalLinks(html: string, baseUrl: string): string[] {
  const base = new URL(baseUrl);
  const found = new Set<string>();
  const re = /<a\s+[^>]*href\s*=\s*["']([^"'#]+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const href = m[1].trim();
    if (!href || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) continue;
    try {
      const u = new URL(href, base);
      if (u.hostname !== base.hostname) continue;
      if (!["http:", "https:"].includes(u.protocol)) continue;
      // Skip obvious binary/asset paths
      if (/\.(png|jpe?g|gif|svg|webp|ico|css|js|pdf|zip|mp4|mp3|woff2?|ttf)(\?|$)/i.test(u.pathname)) continue;
      u.hash = "";
      found.add(u.toString());
    } catch {
      /* ignore */
    }
  }
  return Array.from(found);
}

// Score a URL by how likely it contains useful business info.
// Higher score = crawl earlier.
function scoreUrl(url: string, baseUrl: string): number {
  try {
    const u = new URL(url);
    const base = new URL(baseUrl);
    if (u.toString() === base.toString()) return 100;
    const path = u.pathname.toLowerCase();
    const priority = [
      ["about", 90], ["company", 85], ["team", 80],
      ["service", 88], ["product", 88], ["solution", 85], ["pricing", 92], ["plan", 80],
      ["contact", 90], ["faq", 88], ["help", 80], ["support", 80],
      ["work", 70], ["case", 70], ["portfolio", 70], ["project", 70],
      ["blog", 50], ["news", 45], ["post", 40], ["article", 40],
    ] as const;
    for (const [kw, score] of priority) {
      if (path.includes(kw)) return score;
    }
    // Shallow paths beat deep ones
    const depth = path.split("/").filter(Boolean).length;
    return Math.max(10, 40 - depth * 5);
  } catch {
    return 0;
  }
}

async function fetchPage(url: string, timeoutMs = 10_000): Promise<{ html: string; finalUrl: string } | null> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; ChatbotCrawler/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("text/html") && !ct.includes("text/plain") && !ct.includes("xml")) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 2_000_000) return null;
    return { html: new TextDecoder("utf-8", { fatal: false }).decode(buf), finalUrl: res.url || url };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const url = normalizeUrl(String(body?.url ?? ""));
    if (!url) return json({ error: "Please provide a valid public website URL." }, 400);

    // 1. Fetch the homepage first
    const home = await fetchPage(url, 12_000);
    if (!home) {
      return json(
        { error: "Could not reach the website. It may be down or blocking automated requests." },
        502,
      );
    }

    const homeText = extractText(home.html);
    if (homeText.length < 40) {
      return json(
        { error: "Could not extract meaningful content. The site may render with JavaScript or block crawlers." },
        422,
      );
    }

    // 2. Discover internal links and pick the most informative ones
    const links = extractInternalLinks(home.html, home.finalUrl);
    const ranked = links
      .filter((u) => u !== home.finalUrl)
      .map((u) => ({ u, score: scoreUrl(u, home.finalUrl) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 9) // up to 9 additional pages → 10 total
      .map((x) => x.u);

    // 3. Fetch them in parallel (bounded)
    const subResults = await Promise.all(ranked.map((u) => fetchPage(u, 8_000)));

    type Page = { url: string; text: string };
    const pages: Page[] = [{ url: home.finalUrl, text: homeText }];
    for (let i = 0; i < subResults.length; i++) {
      const r = subResults[i];
      if (!r) continue;
      const text = extractText(r.html);
      if (text.length < 80) continue;
      pages.push({ url: r.finalUrl, text });
    }

    // 4. Assemble a single labeled knowledge document with per-page caps
    const PER_PAGE_MAX = 8_000;
    const TOTAL_MAX = 60_000;
    const parts: string[] = [];
    let total = 0;
    for (const p of pages) {
      const slice = p.text.length > PER_PAGE_MAX ? p.text.slice(0, PER_PAGE_MAX) : p.text;
      const block = `--- PAGE: ${p.url} ---\n${slice}\n`;
      if (total + block.length > TOTAL_MAX) break;
      parts.push(block);
      total += block.length;
    }
    const combined = parts.join("\n");

    return json({
      text: combined,
      length: combined.length,
      source_url: home.finalUrl,
      pages_crawled: pages.length,
      pages: pages.map((p) => p.url),
    });
  } catch (e) {
    console.error("crawl-site error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});