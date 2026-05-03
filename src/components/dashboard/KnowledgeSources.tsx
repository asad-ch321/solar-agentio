import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { FileText, Loader2, Trash2, Upload, RefreshCw, AlertTriangle, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { knowledgeLimits, canUploadKnowledge } from "@/lib/plans";

type KnowledgeSource = {
  id: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  status: "pending" | "processing" | "ready" | "failed";
  error_message: string | null;
  created_at: string;
};

const ACCEPT = ".pdf,.docx,.txt,.md";
const ALLOWED_EXT = ["pdf", "docx", "txt", "md"];

function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function statusBadge(status: KnowledgeSource["status"]) {
  switch (status) {
    case "ready":
      return <Badge className="bg-green-500/15 text-green-600 hover:bg-green-500/15">Ready</Badge>;
    case "processing":
      return <Badge variant="secondary"><Loader2 className="mr-1 h-3 w-3 animate-spin" />Processing</Badge>;
    case "pending":
      return <Badge variant="secondary">Pending</Badge>;
    case "failed":
      return <Badge variant="destructive">Failed</Badge>;
  }
}

export function KnowledgeSources({
  chatbotId,
  userId,
  plan,
}: {
  chatbotId: string;
  userId: string;
  plan: string | null | undefined;
}) {
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const limits = knowledgeLimits(plan);
  const canUpload = canUploadKnowledge(plan);
  const atLimit = sources.length >= limits.maxFiles;

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("knowledge_sources")
      .select("id, file_name, file_size, mime_type, status, error_message, created_at")
      .eq("chatbot_id", chatbotId)
      .order("created_at", { ascending: false });
    if (error) toast.error("Could not load knowledge files");
    setSources((data as KnowledgeSource[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // Poll while anything is processing
    const id = window.setInterval(() => {
      setSources((curr) => {
        if (curr.some((s) => s.status === "processing" || s.status === "pending")) load();
        return curr;
      });
    }, 4000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatbotId]);

  const triggerProcess = async (sourceId: string) => {
    const { error } = await supabase.functions.invoke("parse-knowledge", {
      body: { source_id: sourceId },
    });
    if (error) {
      toast.error("Processing failed", { description: error.message });
    }
    await load();
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!canUpload) {
      toast.error("Upgrade your plan to upload knowledge files.");
      return;
    }
    const file = files[0];

    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!ALLOWED_EXT.includes(ext)) {
      toast.error(`Unsupported file. Allowed: ${ALLOWED_EXT.join(", ")}`);
      return;
    }
    const sizeMb = file.size / 1024 / 1024;
    if (sizeMb > limits.maxFileSizeMb) {
      toast.error(`File too large (max ${limits.maxFileSizeMb} MB on your plan)`);
      return;
    }
    if (atLimit) {
      toast.error(`File limit reached (${limits.maxFiles} on your plan)`);
      return;
    }

    setUploading(true);
    try {
      const safeName = file.name.replace(/[^\w.\-]/g, "_");
      const path = `knowledge/${userId}/${chatbotId}/${Date.now()}-${safeName}`;

      const { error: upErr } = await supabase.storage
        .from("chatbot-assets")
        .upload(path, file, { contentType: file.type || undefined, upsert: false });
      if (upErr) throw upErr;

      const { data: inserted, error: insErr } = await supabase
        .from("knowledge_sources")
        .insert({
          chatbot_id: chatbotId,
          user_id: userId,
          file_name: file.name,
          file_size: file.size,
          mime_type: file.type || "application/octet-stream",
          storage_path: path,
          status: "pending",
        })
        .select("id")
        .single();
      if (insErr || !inserted) throw insErr || new Error("Insert failed");

      toast.success("Uploaded — processing now…");
      await load();
      // Fire & forget processing trigger
      triggerProcess(inserted.id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Upload failed";
      toast.error("Upload failed", { description: msg });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDelete = async (s: KnowledgeSource) => {
    if (!confirm(`Delete "${s.file_name}"? The Agent will stop using it.`)) return;
    // Find storage path from row
    const { data: row } = await supabase
      .from("knowledge_sources")
      .select("storage_path")
      .eq("id", s.id)
      .maybeSingle();
    if (row?.storage_path) {
      await supabase.storage.from("chatbot-assets").remove([row.storage_path]);
    }
    const { error } = await supabase.from("knowledge_sources").delete().eq("id", s.id);
    if (error) {
      toast.error("Delete failed");
      return;
    }
    toast.success("Deleted");
    setSources((curr) => curr.filter((x) => x.id !== s.id));
  };

  if (!canUpload) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-start gap-3">
          <Lock className="h-5 w-5 text-muted-foreground mt-0.5" />
          <div className="flex-1">
            <h3 className="font-display text-lg font-semibold">Knowledge files</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Upload PDFs, DOCX, or TXT files (brochures, spec sheets, FAQs) to train your Agent — available on Starter and above.
            </p>
            <Button asChild className="mt-4" size="sm">
              <Link to="/dashboard/billing">Upgrade plan</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const usedPct = limits.maxFiles > 0 ? Math.min(100, (sources.length / limits.maxFiles) * 100) : 0;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="font-display text-lg font-semibold">Knowledge files</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload PDFs, DOCX, TXT, or MD files. Agent reads them to answer visitor questions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <Button
            onClick={() => inputRef.current?.click()}
            disabled={uploading || atLimit}
            size="sm"
          >
            {uploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading…
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Upload file
              </>
            )}
          </Button>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
          <span>{sources.length} of {limits.maxFiles} files used · max {limits.maxFileSizeMb} MB each</span>
        </div>
        <Progress value={usedPct} className="h-1.5" />
      </div>

      {loading ? (
        <div className="py-8 text-center text-sm text-muted-foreground">
          <Loader2 className="mx-auto h-5 w-5 animate-spin" />
        </div>
      ) : sources.length === 0 ? (
        <div className="py-8 text-center text-sm text-muted-foreground border border-dashed border-border rounded-lg">
          No files yet. Upload your first brochure or FAQ to boost answer accuracy.
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {sources.map((s) => (
            <li key={s.id} className="flex items-center gap-3 p-3">
              <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium truncate">{s.file_name}</p>
                  {statusBadge(s.status)}
                </div>
                <p className="text-xs text-muted-foreground">
                  {fmtBytes(s.file_size)} · {new Date(s.created_at).toLocaleDateString()}
                </p>
                {s.status === "failed" && s.error_message && (
                  <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    {s.error_message}
                  </p>
                )}
              </div>
              {s.status === "failed" && (
                <Button variant="ghost" size="sm" onClick={() => triggerProcess(s.id)}>
                  <RefreshCw className="h-4 w-4" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleDelete(s)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}