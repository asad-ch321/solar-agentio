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

// ---------- Limits / config ----------
const MAX_PAGES = 100;
const PAGE_TIMEOUT_MS = 10_000;
const HOMEPAGE_TIMEOUT_MS = 12_000;
const SITEMAP_TIMEOUT_MS = 10_000;
const MAX_BYTES_PER_PAGE = 2_000_000;
const PER_PAGE_TEXT_MAX = 8_000;
const TOTAL_TEXT_MAX = 200_000;
const CONCURRENCY = 5;

// Skip patterns (per spec: #, ?, login, admin, cart) plus common noise.
const SKIP_PATH_RE = /(?:^|\/)(login|signin|sign-in|signup|sign-up|register|admin|cart|checkout|account|wp-admin|wp-login|logout)(?:\/|$)/i;
const SKIP_EXT_RE = /\.(png|jpe?g|gif|svg|webp|ico|css|js|mjs|pdf|zip|rar|7z|tar|gz|mp4|mp3|wav|mov|avi|webm|woff2?|ttf|eot|xml|json|csv|xlsx?|docx?|pptx?)(\?|$)/i;

// ---------- URL helpers ----------
function normalizeUrl(input: string): string | null {
  let u = input.trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try {
    const parsed = new URL(u);
    if (!["http:", "https:"].includes(parsed.protocol)) return null;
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
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return null;
  }
}

function sameRegistrableDomain(a: string, b: string): boolean {
  // Treat "example.com" and "www.example.com" as the same site.
  const norm = (h: string) => h.toLowerCase().replace(/^www\./, "");
  return norm(a) === norm(b);
}

function shouldSkipUrl(urlStr: string, baseHost: string): boolean {
  try {
    const u = new URL(urlStr);
    if (!["http:", "https:"].includes(u.protocol)) return true;
    if (!sameRegistrableDomain(u.hostname, baseHost)) return true;
    // Skip URLs that look like auth/cart/etc. (path based check below).
    // Allow query strings — many CMSs (WordPress, Shopify) rely on them for content.
    if (SKIP_PATH_RE.test(u.pathname)) return true;
    if (SKIP_EXT_RE.test(u.pathname)) return true;
    return false;
  } catch {
    return true;
  }
}

function canonicalize(urlStr: string): string {
  try {
    const u = new URL(urlStr);
    u.hash = "";
    // Strip common tracking params for de-duplication.
    const drop = ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","gclid","fbclid","mc_cid","mc_eid","ref","ref_src"];
    drop.forEach((k) => u.searchParams.delete(k));
    // Strip trailing slash (except root) for de-duplication.
    if (u.pathname.length > 1 && u.pathname.endsWith("/")) {
      u.pathname = u.pathname.replace(/\/+$/, "");
    }
    return u.toString();
  } catch {
    return urlStr;
  }
}

// ---------- HTML / text extraction ----------
function extractText(html: string): string {
  const metaParts: string[] = [];
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  if (title) metaParts.push(title);
  const metaRe = /<meta\s+[^>]*(?:name|property)\s*=\s*["'](?:description|keywords|og:title|og:description|twitter:title|twitter:description)["'][^>]*content\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let metaMatch: RegExpExecArray | null;
  while ((metaMatch = metaRe.exec(html)) !== null) metaParts.push(metaMatch[1]);
  let s = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  s = s.replace(/<\/(p|div|section|article|li|h[1-6]|tr|br)>/gi, "\n");
  s = s.replace(/<br\s*\/?>(?=)/gi, "\n");
  s = s.replace(/<[^>]+>/g, " ");
  s = s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'");
  s = [metaParts.join("\n"), s].filter(Boolean).join("\n\n");
  s = s.replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n\n").replace(/^\s+|\s+$/g, "");
  return s;
}

function countWords(text: string): number {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

function extractInternalLinks(html: string, baseUrl: string): string[] {
  const base = new URL(baseUrl);
  const found = new Set<string>();
  const re = /<a\s+[^>]*href\s*=\s*["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const href = m[1].trim();
    if (!href) continue;
    if (/^(mailto:|tel:|javascript:|data:)/i.test(href)) continue;
    try {
      const u = new URL(href, base);
      if (shouldSkipUrl(u.toString(), base.hostname)) continue;
      found.add(canonicalize(u.toString()));
    } catch { /* ignore */ }
  }
  return Array.from(found);
}

function extractScriptUrls(html: string, baseUrl: string): string[] {
  const base = new URL(baseUrl);
  const found = new Set<string>();
  const re = /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const src = m[1].trim();
    if (!src || /^(data:|blob:)/i.test(src)) continue;
    try {
      const u = new URL(src, base);
      if (!sameRegistrableDomain(u.hostname, base.hostname)) continue;
      if (/\.m?js(?:\?|$)/i.test(u.pathname)) found.add(u.toString());
    } catch { /* ignore */ }
  }
  return Array.from(found);
}

function extractTextFromJavaScript(js: string): { text: string; links: string[] } {
  const chunks: string[] = [];
  const links = new Set<string>();
  const strRe = /(["'`])((?:\\.|(?!\1)[\s\S]){3,}?)\1/g;
  let m: RegExpExecArray | null;
  while ((m = strRe.exec(js)) !== null) {
    let value = m[2]
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, " ")
      .replace(/\\t/g, " ")
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\`/g, "`");
    if (/^\/[a-z0-9][a-z0-9/_-]*(?:\/[a-z0-9_-]+)?$/i.test(value)) links.add(value);
    value = value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (value.length < 24 || value.length > 600) continue;
    if (!/[a-zA-Z]/.test(value) || !/[\s.,!?-]/.test(value)) continue;
    if (/^(className|aria-|https?:|\/assets\/|data:image|function|return |const |let |var )/i.test(value)) continue;
    chunks.push(value);
  }
  return {
    text: Array.from(new Set(chunks)).slice(0, 350).join("\n"),
    links: Array.from(links),
  };
}

// Lightweight sitemap.xml parser (handles sitemapindex + urlset, including .xml.gz is NOT supported).
function extractSitemapUrls(xml: string): { pages: string[]; sitemaps: string[] } {
  const pages: string[] = [];
  const sitemaps: string[] = [];
  // Detect sitemap index entries
  const smRe = /<sitemap\b[\s\S]*?<loc>\s*([^<\s]+)\s*<\/loc>[\s\S]*?<\/sitemap>/gi;
  let m: RegExpExecArray | null;
  while ((m = smRe.exec(xml)) !== null) sitemaps.push(m[1].trim());
  // Detect urlset entries
  const urlRe = /<url\b[\s\S]*?<loc>\s*([^<\s]+)\s*<\/loc>[\s\S]*?<\/url>/gi;
  while ((m = urlRe.exec(xml)) !== null) pages.push(m[1].trim());
  // Fallback: any <loc> tags if structure is non-standard
  if (pages.length === 0 && sitemaps.length === 0) {
    const locRe = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
    while ((m = locRe.exec(xml)) !== null) pages.push(m[1].trim());
  }
  return { pages, sitemaps };
}

// ---------- Network ----------
async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  accept = "text/html,application/xhtml+xml",
): Promise<{ ok: true; body: string; finalUrl: string; contentType: string } | { ok: false; status: number | null; error: string }> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; ChatbotCrawler/1.0; +https://lovable.dev)",
        Accept: accept,
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES_PER_PAGE) {
      return { ok: false, status: res.status, error: "Response too large" };
    }
    const body = new TextDecoder("utf-8", { fatal: false }).decode(buf);
    return { ok: true, body, finalUrl: res.url || url, contentType: ct };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "fetch failed";
    return { ok: false, status: null, error: /aborted/i.test(msg) ? "Timeout" : msg };
  } finally {
    clearTimeout(t);
  }
}

async function extractSpaFallbackFromScripts(html: string, pageUrl: string, baseHost: string): Promise<{ text: string; links: string[] }> {
  const scriptUrls = extractScriptUrls(html, pageUrl).slice(0, 6);
  const textParts: string[] = [];
  const links = new Set<string>();
  await Promise.all(scriptUrls.map(async (scriptUrl) => {
    const res = await fetchWithTimeout(scriptUrl, PAGE_TIMEOUT_MS, "application/javascript,text/javascript,*/*");
    if (!res.ok) return;
    const extracted = extractTextFromJavaScript(res.body);
    if (extracted.text) textParts.push(extracted.text);
    for (const path of extracted.links) {
      try {
        const u = canonicalize(new URL(path, pageUrl).toString());
        if (!shouldSkipUrl(u, baseHost)) links.add(u);
      } catch { /* ignore */ }
    }
  }));
  return { text: Array.from(new Set(textParts)).join("\n"), links: Array.from(links) };
}

// Try to discover the sitemap (sitemap.xml; recurse into sitemap indexes, with caps).
async function discoverFromSitemap(baseUrl: string, baseHost: string): Promise<string[]> {
  const collected = new Set<string>();
  const queue: string[] = [];
  const tried = new Set<string>();
  const root = new URL(baseUrl);
  queue.push(new URL("/sitemap.xml", root).toString());
  queue.push(new URL("/sitemap_index.xml", root).toString());

  let processedSitemaps = 0;
  while (queue.length && processedSitemaps < 5 && collected.size < MAX_PAGES * 2) {
    const sm = queue.shift()!;
    if (tried.has(sm)) continue;
    tried.add(sm);
    const res = await fetchWithTimeout(sm, SITEMAP_TIMEOUT_MS, "application/xml,text/xml");
    if (!res.ok) continue;
    if (!/xml/.test(res.contentType) && !/<urlset|<sitemapindex|<loc>/i.test(res.body)) continue;
    processedSitemaps += 1;
    const { pages, sitemaps } = extractSitemapUrls(res.body);
    for (const p of pages) {
      const norm = canonicalize(p);
      if (shouldSkipUrl(norm, baseHost)) continue;
      collected.add(norm);
      if (collected.size >= MAX_PAGES * 2) break;
    }
    for (const s of sitemaps) {
      try {
        const u = new URL(s);
        if (sameRegistrableDomain(u.hostname, baseHost)) queue.push(u.toString());
      } catch { /* ignore */ }
    }
  }
  return Array.from(collected);
}

// ---------- Scoring (used to rank discovered links) ----------
function scoreUrl(url: string, baseUrl: string): number {
  try {
    const u = new URL(url);
    const base = new URL(baseUrl);
    if (canonicalize(u.toString()) === canonicalize(base.toString())) return 1000;
    const path = u.pathname.toLowerCase();
    const priority: Array<[string, number]> = [
      ["pricing", 95], ["plan", 88], ["about", 90], ["company", 85], ["team", 80],
      ["service", 88], ["product", 88], ["solution", 85],
      ["contact", 90], ["faq", 92], ["help", 82], ["support", 82],
      ["work", 70], ["case", 70], ["portfolio", 70], ["project", 70],
      ["doc", 75], ["guide", 70],
      ["blog", 50], ["news", 45], ["post", 40], ["article", 40],
    ];
    for (const [kw, score] of priority) if (path.includes(kw)) return score;
    const depth = path.split("/").filter(Boolean).length;
    return Math.max(10, 50 - depth * 6);
  } catch {
    return 0;
  }
}

// ---------- Core crawl ----------
type CrawlEvent =
  | { type: "start"; total_planned: number; source_url: string }
  | { type: "discovered"; total_planned: number }
  | { type: "page"; index: number; total: number; url: string; words: number; ok: true }
  | { type: "failed"; url: string; reason: string }
  | { type: "done"; pages_crawled: number; failed: number; words: number; length: number; source_url: string; pages: string[]; failed_pages: Array<{ url: string; reason: string }>; text: string };

type CrawlResult = {
  text: string;
  length: number;
  words: number;
  source_url: string;
  pages_crawled: number;
  pages: string[];
  failed_pages: Array<{ url: string; reason: string }>;
};

async function runCrawl(startUrl: string, emit: (e: CrawlEvent) => void | Promise<void>): Promise<CrawlResult | { error: string; status: number }> {
  // 1. Fetch homepage.
  const home = await fetchWithTimeout(startUrl, HOMEPAGE_TIMEOUT_MS);
  if (!home.ok) {
    return { error: "Could not reach the website. It may be down or blocking automated requests.", status: 502 };
  }
  if (!/text\/html|text\/plain|xml/.test(home.contentType)) {
    return { error: "The URL did not return a web page.", status: 415 };
  }
  const finalHome = canonicalize(home.finalUrl || startUrl);
  const baseHost = new URL(finalHome).hostname;
  let homeText = extractText(home.body);
  const spaFallback = homeText.length < 3_000 || extractInternalLinks(home.body, finalHome).length === 0
    ? await extractSpaFallbackFromScripts(home.body, finalHome, baseHost)
    : { text: "", links: [] };
  if (spaFallback.text) homeText = [homeText, spaFallback.text].filter(Boolean).join("\n\n");
  if (homeText.length < 40) {
    return { error: "Could not extract meaningful content. The site may render with JavaScript or block crawlers.", status: 422 };
  }

  // 2. Plan the URL list. Prefer sitemap; fallback to homepage links + BFS.
  const planned = new Set<string>([finalHome]);
  const sitemapUrls = await discoverFromSitemap(finalHome, baseHost);
  if (sitemapUrls.length > 0) {
    for (const u of sitemapUrls) {
      planned.add(u);
      if (planned.size >= MAX_PAGES) break;
    }
  }

  // Always also seed with homepage links so we cover sites without sitemaps.
  const homeLinks = extractInternalLinks(home.body, finalHome);
  for (const u of [...homeLinks, ...spaFallback.links]) {
    if (planned.size >= MAX_PAGES) break;
    planned.add(canonicalize(u));
  }

  // Rank planned URLs (homepage first, then by score).
  const queue: string[] = Array.from(planned)
    .map((u) => ({ u, s: scoreUrl(u, finalHome) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, MAX_PAGES)
    .map((x) => x.u);

  await emit({ type: "start", total_planned: queue.length, source_url: finalHome });

  // 3. Crawl. We process the homepage from cache, then crawl others with bounded concurrency.
  type Page = { url: string; text: string; words: number };
  const pages: Page[] = [];
  const failed: Array<{ url: string; reason: string }> = [];
  const seen = new Set<string>([finalHome]);

  // Emit homepage as page 1.
  const homeWords = countWords(homeText);
  pages.push({ url: finalHome, text: homeText, words: homeWords });
  await emit({ type: "page", index: 1, total: queue.length, url: finalHome, words: homeWords, ok: true });

  // Build worklist (skip homepage; it's already done).
  const worklist = queue.filter((u) => u !== finalHome);
  let processedCount = 1; // homepage counts as 1

  // Discovered-on-the-fly links (BFS) — collected during crawl, processed if room remains.
  const extras: string[] = [];

  let cursor = 0;
  const total = () => Math.min(MAX_PAGES, pages.length + worklist.length - cursor + extras.length + (worklist.length - cursor === 0 ? 0 : 0));

  async function workerStep(): Promise<boolean> {
    // Pull next URL — first from worklist, then from extras.
    let next: string | undefined;
    while (cursor < worklist.length) {
      const candidate = worklist[cursor++];
      if (!seen.has(candidate)) { next = candidate; break; }
    }
    if (!next) {
      while (extras.length) {
        const candidate = extras.shift()!;
        if (seen.has(candidate)) continue;
        if (pages.length + 1 > MAX_PAGES) return false;
        next = candidate; break;
      }
    }
    if (!next) return false;
    if (pages.length >= MAX_PAGES) return false;
    seen.add(next);

    const res = await fetchWithTimeout(next, PAGE_TIMEOUT_MS);
    if (!res.ok) {
      failed.push({ url: next, reason: res.error });
      await emit({ type: "failed", url: next, reason: res.error });
      return true;
    }
    if (!/text\/html|text\/plain/.test(res.contentType)) {
      failed.push({ url: next, reason: "Non-HTML content" });
      await emit({ type: "failed", url: next, reason: "Non-HTML content" });
      return true;
    }
    let text = extractText(res.body);
    const fallback = text.length < 3_000 || extractInternalLinks(res.body, res.finalUrl).length === 0
      ? await extractSpaFallbackFromScripts(res.body, res.finalUrl, baseHost)
      : { text: "", links: [] };
    if (fallback.text) text = [text, fallback.text].filter(Boolean).join("\n\n");
    if (text.length < 80) {
      failed.push({ url: next, reason: "No readable text" });
      await emit({ type: "failed", url: next, reason: "No readable text" });
      return true;
    }
    const words = countWords(text);
    pages.push({ url: canonicalize(res.finalUrl), text, words });
    processedCount += 1;
    await emit({
      type: "page",
      index: pages.length,
      total: Math.max(total(), pages.length),
      url: canonicalize(res.finalUrl),
      words,
      ok: true,
    });

    // BFS: harvest fresh links if we still have room and the planned queue is shallow.
    if (pages.length + worklist.length - cursor < MAX_PAGES) {
      const newLinks = [...extractInternalLinks(res.body, res.finalUrl), ...fallback.links];
      let added = 0;
      for (const l of newLinks) {
        if (seen.has(l)) continue;
        if (worklist.includes(l) || extras.includes(l)) continue;
        extras.push(l);
        added += 1;
        if (added >= 10) break; // don't explode the queue per page
      }
      if (added > 0) {
        await emit({ type: "discovered", total_planned: Math.min(MAX_PAGES, pages.length + worklist.length - cursor + extras.length) });
      }
    }
    return true;
  }

  // Run workers in parallel, each pulling work until the queue drains.
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      // Each worker keeps pulling until there's nothing left or we hit MAX_PAGES.
      // eslint-disable-next-line no-constant-condition
      while (true) {
        if (pages.length >= MAX_PAGES) return;
        const did = await workerStep();
        if (!did) return;
      }
    }),
  );

  // 4. Assemble combined knowledge document.
  const parts: string[] = [];
  let totalLen = 0;
  let totalWords = 0;
  for (const p of pages) {
    const slice = p.text.length > PER_PAGE_TEXT_MAX ? p.text.slice(0, PER_PAGE_TEXT_MAX) : p.text;
    const block = `--- PAGE: ${p.url} ---\n${slice}\n`;
    if (totalLen + block.length > TOTAL_TEXT_MAX) break;
    parts.push(block);
    totalLen += block.length;
    totalWords += countWords(slice);
  }
  const combined = parts.join("\n");

  const result: CrawlResult = {
    text: combined,
    length: combined.length,
    words: totalWords,
    source_url: finalHome,
    pages_crawled: pages.length,
    pages: pages.map((p) => p.url),
    failed_pages: failed,
  };

  await emit({
    type: "done",
    pages_crawled: result.pages_crawled,
    failed: failed.length,
    words: result.words,
    length: result.length,
    source_url: result.source_url,
    pages: result.pages,
    failed_pages: result.failed_pages,
    text: result.text,
  });

  return result;
}

// ---------- HTTP entry ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // Require authenticated user — crawling is expensive and owner-only.
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return json({ error: "Unauthorized" }, 401);
  }
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const token = authHeader.replace("Bearer ", "");
  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  if (userErr || !userData?.user?.id) {
    return json({ error: "Unauthorized" }, 401);
  }

  let body: { url?: unknown; stream?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }
  const url = normalizeUrl(String(body?.url ?? ""));
  if (!url) return json({ error: "Please provide a valid public website URL." }, 400);
  const wantStream = body?.stream === true;

  // Streaming response (SSE-style, newline-delimited JSON events).
  if (wantStream) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (e: CrawlEvent) => {
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
          } catch { /* client gone */ }
        };
        try {
          const r = await runCrawl(url, send);
          if ("error" in r) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "error", error: r.error, status: r.status })}\n\n`));
          }
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Unknown error";
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "error", error: msg, status: 500 })}\n\n`));
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  }

  // Non-streaming JSON fallback (kept for compatibility).
  try {
    const r = await runCrawl(url, () => {});
    if ("error" in r) return json({ error: r.error }, r.status);
    return json({
      text: r.text,
      length: r.length,
      words: r.words,
      source_url: r.source_url,
      pages_crawled: r.pages_crawled,
      pages: r.pages,
      failed_pages: r.failed_pages,
    });
  } catch (e) {
    console.error("crawl-site error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});