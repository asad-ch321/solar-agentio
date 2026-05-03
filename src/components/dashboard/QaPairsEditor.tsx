import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, MessageCircleQuestion } from "lucide-react";

export type QaPair = { question: string; answer: string };

export function normalizeQaPairs(raw: unknown): QaPair[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const r = item as Record<string, unknown>;
      const q = typeof r.question === "string" ? r.question : "";
      const a = typeof r.answer === "string" ? r.answer : "";
      return { question: q, answer: a };
    })
    .filter((x): x is QaPair => x !== null);
}

export function QaPairsEditor({
  value,
  onChange,
  max = 50,
}: {
  value: QaPair[];
  onChange: (next: QaPair[]) => void;
  max?: number;
}) {
  const update = (i: number, field: keyof QaPair, v: string) => {
    const next = [...value];
    next[i] = { ...next[i], [field]: v };
    onChange(next);
  };
  const add = () => {
    if (value.length >= max) return;
    onChange([...value, { question: "", answer: "" }]);
  };
  const remove = (i: number) => {
    onChange(value.filter((_, idx) => idx !== i));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Label className="flex items-center gap-2">
            <MessageCircleQuestion className="h-4 w-4" />
            Q&amp;A pairs
          </Label>
          <p className="text-xs text-muted-foreground mt-1">
            Add common questions and the exact answers your Agent should give.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={add} disabled={value.length >= max}>
          <Plus className="mr-1 h-4 w-4" /> Add Q&amp;A
        </Button>
      </div>

      {value.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No Q&amp;A pairs yet. Click "Add Q&amp;A" to create your first one.
        </div>
      ) : (
        <ul className="space-y-3">
          {value.map((pair, i) => (
            <li key={i} className="rounded-lg border border-border bg-background p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">Pair #{i + 1}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => remove(i)}
                  className="text-destructive hover:text-destructive h-7 px-2"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <Input
                placeholder="Question (e.g. What areas do you serve?)"
                value={pair.question}
                onChange={(e) => update(i, "question", e.target.value)}
                maxLength={300}
              />
              <Textarea
                placeholder="Exact answer the Agent should give"
                value={pair.answer}
                onChange={(e) => update(i, "answer", e.target.value)}
                rows={3}
                maxLength={2000}
              />
            </li>
          ))}
        </ul>
      )}

      {value.length > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          {value.length} of {max} pairs
        </p>
      )}
    </div>
  );
}