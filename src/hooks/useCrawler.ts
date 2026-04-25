import { useCallback, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type CrawlerProgress = {
  status: "idle" | "running" | "done" | "error";
  totalPlanned: number;
  currentIndex: number;
  currentUrl: string | null;
  pagesCrawled: string[];
  failedPages: { url: string; reason: string }[];
  words: number;
  text: string;
  sourceUrl: string | null;
  length: number;
  error: string | null;
};

const initialProgress: CrawlerProgress = {
  status: "idle",
  totalPlanned: 0,
  currentIndex: 0,
  currentUrl: null,
  pagesCrawled: [],
  failedPages: [],
  words: 0,
  text: "",
  sourceUrl: null,
  length: 0,
  error: null,
};

/**
 * Streams progress events from the crawl-site edge function.
 * The edge function returns a `text/event-stream` response with
 * newline-delimited `data: { ...json }` events.
 */
export function useCrawler() {
  const [progress, setProgress] = useState<CrawlerProgress>(initialProgress);
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => setProgress(initialProgress), []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const crawl = useCallback(async (url: string): Promise<CrawlerProgress> => {
    const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID as string;
    const anon = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
    const endpoint = `https://${projectId}.supabase.co/functions/v1/crawl-site`;

    const controller = new AbortController();
    abortRef.current = controller;

    setProgress({ ...initialProgress, status: "running" });

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token ?? anon;

    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          apikey: anon,
          Authorization: `Bearer ${token}`,
          Accept: "text/event-stream",
        },
        body: JSON.stringify({ url, stream: true }),
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Network error";
      const next = { ...initialProgress, status: "error" as const, error: msg };
      setProgress(next);
      return next;
    }

    if (!res.ok || !res.body) {
      let errMsg = `Request failed (${res.status})`;
      try {
        const j = await res.json();
        if (j?.error) errMsg = j.error;
      } catch { /* ignore */ }
      const next = { ...initialProgress, status: "error" as const, error: errMsg };
      setProgress(next);
      return next;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    let finalState: CrawlerProgress = { ...initialProgress, status: "running" };

    const apply = (e: any) => {
      setProgress((prev) => {
        let next = prev;
        if (e.type === "start") {
          next = { ...prev, totalPlanned: e.total_planned, sourceUrl: e.source_url };
        } else if (e.type === "discovered") {
          next = { ...prev, totalPlanned: Math.max(prev.totalPlanned, e.total_planned) };
        } else if (e.type === "page") {
          next = {
            ...prev,
            currentIndex: e.index,
            currentUrl: e.url,
            totalPlanned: Math.max(prev.totalPlanned, e.total),
            pagesCrawled: [...prev.pagesCrawled, e.url],
            words: prev.words + (e.words ?? 0),
          };
        } else if (e.type === "failed") {
          next = {
            ...prev,
            failedPages: [...prev.failedPages, { url: e.url, reason: e.reason }],
          };
        } else if (e.type === "done") {
          next = {
            ...prev,
            status: "done",
            text: e.text ?? "",
            length: e.length ?? 0,
            words: e.words ?? prev.words,
            sourceUrl: e.source_url ?? prev.sourceUrl,
            pagesCrawled: e.pages ?? prev.pagesCrawled,
            failedPages: e.failed_pages ?? prev.failedPages,
            currentUrl: null,
          };
        } else if (e.type === "error") {
          next = { ...prev, status: "error", error: e.error ?? "Crawl failed" };
        }
        finalState = next;
        return next;
      });
    };

    try {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        // Split SSE messages (separated by blank line).
        let idx: number;
        while ((idx = buf.indexOf("\n\n")) !== -1) {
          const raw = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          // Each block is one or more `data: ...` lines.
          const dataLines = raw
            .split("\n")
            .filter((l) => l.startsWith("data:"))
            .map((l) => l.slice(5).trim())
            .join("");
          if (!dataLines) continue;
          try {
            const evt = JSON.parse(dataLines);
            apply(evt);
          } catch { /* ignore malformed line */ }
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Stream error";
      const next: CrawlerProgress = { ...finalState, status: "error", error: msg };
      setProgress(next);
      return next;
    }
    abortRef.current = null;
    return finalState;
  }, []);

  return { progress, crawl, reset, cancel };
}