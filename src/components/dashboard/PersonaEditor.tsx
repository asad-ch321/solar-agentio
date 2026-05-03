import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UserCog } from "lucide-react";

export const PERSONA_OPTIONS: { value: string; label: string; desc: string }[] = [
  {
    value: "residential_solar",
    label: "Residential Solar",
    desc: "For homeowners — bill savings, ROI, financing, rooftop systems",
  },
  {
    value: "commercial_solar",
    label: "Commercial / Industrial Solar",
    desc: "For businesses — capex/opex, kW sizing, tax benefits, PPAs",
  },
  {
    value: "support",
    label: "Customer Support",
    desc: "Post-installation — performance, warranty, maintenance, app help",
  },
  {
    value: "custom",
    label: "Custom (use only owner instructions)",
    desc: "No preset persona — Agent uses only your instructions below",
  },
];

export function PersonaEditor({
  persona,
  systemPrompt,
  onPersonaChange,
  onPromptChange,
}: {
  persona: string;
  systemPrompt: string;
  onPersonaChange: (v: string) => void;
  onPromptChange: (v: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label className="flex items-center gap-2">
          <UserCog className="h-4 w-4" />
          Agent persona
        </Label>
        <p className="text-xs text-muted-foreground">
          Choose a preset that matches your business focus. The Agent adapts its tone & priorities.
        </p>
        <Select value={persona || "residential_solar"} onValueChange={onPersonaChange}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERSONA_OPTIONS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                <div className="flex flex-col">
                  <span className="font-medium">{p.label}</span>
                  <span className="text-xs text-muted-foreground">{p.desc}</span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Custom instructions (optional)</Label>
        <p className="text-xs text-muted-foreground">
          Add extra rules — e.g. "Always mention our 25-year warranty" or "Never quote a price without a site survey."
        </p>
        <Textarea
          value={systemPrompt}
          onChange={(e) => onPromptChange(e.target.value)}
          placeholder="Optional extra instructions for your Agent…"
          rows={4}
          maxLength={2000}
        />
        <p className="text-xs text-muted-foreground text-right">
          {systemPrompt.length}/2000
        </p>
      </div>
    </div>
  );
}