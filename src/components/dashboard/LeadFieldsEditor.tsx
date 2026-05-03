import { useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { LeadField, LeadFieldKey } from "@/lib/chatbot-config";

type Props = {
  fields: LeadField[];
  onChange: (next: LeadField[]) => void;
};

const idOf = (f: LeadField) =>
  f.key === "custom" ? `custom:${f.custom_id || f.label}` : f.key;

const Row = ({
  field,
  onPatch,
  onRemove,
}: {
  field: LeadField;
  onPatch: (patch: Partial<LeadField>) => void;
  onRemove?: () => void;
}) => {
  const id = idOf(field);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  const isContact = field.key === "name" || field.key === "email";

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 rounded-lg border border-border bg-card p-3"
    >
      <button
        type="button"
        className="cursor-grab text-muted-foreground hover:text-foreground active:cursor-grabbing"
        aria-label="Drag to reorder"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <div className="flex-1">
        {field.key === "custom" ? (
          <Input
            value={field.label}
            onChange={(e) => onPatch({ label: e.target.value })}
            placeholder="Custom field label"
            className="h-8 text-sm"
          />
        ) : (
          <div className="flex items-center gap-2 text-sm font-medium">
            {field.label}
            {isContact && (
              <Badge variant="secondary" className="text-[10px]">
                Recommended
              </Badge>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Label htmlFor={`${id}-req`} className="text-[11px] text-muted-foreground">
          Required
        </Label>
        <Switch
          id={`${id}-req`}
          checked={field.required}
          disabled={!field.enabled}
          onCheckedChange={(v) => onPatch({ required: v })}
        />
      </div>

      <div className="flex items-center gap-2 border-l border-border pl-3">
        <Label htmlFor={`${id}-on`} className="text-[11px] text-muted-foreground">
          On
        </Label>
        <Switch
          id={`${id}-on`}
          checked={field.enabled}
          onCheckedChange={(v) => onPatch({ enabled: v })}
        />
      </div>

      {onRemove && (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-8 w-8 text-muted-foreground hover:text-destructive"
          onClick={onRemove}
          aria-label="Remove field"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
};

export const LeadFieldsEditor = ({ fields, onChange }: Props) => {
  const [customCounter, setCustomCounter] = useState(1);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = fields.findIndex((f) => idOf(f) === active.id);
    const newIndex = fields.findIndex((f) => idOf(f) === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onChange(arrayMove(fields, oldIndex, newIndex));
  };

  const patchAt = (i: number, patch: Partial<LeadField>) => {
    const next = [...fields];
    next[i] = { ...next[i], ...patch };
    onChange(next);
  };

  const removeAt = (i: number) => {
    const next = fields.filter((_, idx) => idx !== i);
    onChange(next);
  };

  const addCustom = () => {
    const customId = `custom_${Date.now()}`;
    onChange([
      ...fields,
      {
        key: "custom" as LeadFieldKey,
        label: `Custom Field ${customCounter}`,
        enabled: true,
        required: false,
        custom_id: customId,
      },
    ]);
    setCustomCounter((n) => n + 1);
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-base font-semibold">Lead capture fields</h3>
        <p className="text-xs text-muted-foreground">
          Choose what to ask visitors before chat begins. Drag to reorder — the Agent will
          ask for them in this order. Email is required to save the lead.
        </p>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={fields.map(idOf)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {fields.map((f, i) => (
              <Row
                key={idOf(f)}
                field={f}
                onPatch={(p) => patchAt(i, p)}
                onRemove={f.key === "custom" ? () => removeAt(i) : undefined}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <Button type="button" variant="outline" size="sm" onClick={addCustom}>
        <Plus className="mr-2 h-3.5 w-3.5" /> Add custom field
      </Button>
    </div>
  );
};
