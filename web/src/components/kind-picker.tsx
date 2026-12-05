import { Footprints, MapPin, Utensils, type LucideIcon } from "lucide-react";
import type { EntryKind } from "../api.ts";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { type TagColor, Tooltip } from "@kujoforall/paper-ui";

/* What each kind of plan looks like, everywhere one is drawn. */
export const ENTRY_KINDS: Record<EntryKind, { label: string; icon: LucideIcon; color: TagColor }> = {
  activity: { label: "Activity", icon: Footprints, color: "orange" },
  meal: { label: "Meal", icon: Utensils, color: "yellow" },
  place: { label: "Place", icon: MapPin, color: "green" },
};

/* Choosing a kind by its picture. Small, it is three icons in a row for the line
   under each day; large, it is three labelled tiles for a dialog. */
export function KindPicker({ value, onChange, size = "sm" }: { value: EntryKind; onChange: (kind: EntryKind) => void; size?: "sm" | "lg" }) {
  return (
    <div role="radiogroup" aria-label="Kind" className={cn("flex", size === "sm" ? "gap-0.5" : "gap-2")}>
      {(Object.keys(ENTRY_KINDS) as EntryKind[]).map((kind) => {
        const { label, icon: Icon, color } = ENTRY_KINDS[kind];
        const chosen = kind === value;
        const tile = (
          <button
            key={kind}
            type="button"
            role="radio"
            aria-checked={chosen}
            aria-label={size === "sm" ? label : undefined}
            onClick={() => onChange(kind)}
            className={cn(
              "flex items-center justify-center transition-[background-color,color,box-shadow,transform] duration-(--duration-base) ease-out-notion active:scale-95",
              size === "sm" ? "size-7 rounded-control [&_svg]:size-3.5" : "flex-1 flex-col gap-1.5 rounded-surface px-3 py-4 text-sm font-medium [&_svg]:size-5",
              !chosen && "text-ink-tertiary hover:bg-tint-hover hover:text-ink",
            )}
            style={chosen ? { backgroundColor: `var(--tag-${color}-bg)`, color: `var(--tag-${color}-ink)`, boxShadow: `inset 0 0 0 1px var(--tag-${color}-ink)` } : undefined}
          >
            <Icon />
            {size === "lg" && label}
          </button>
        );
        return size === "sm" ? (
          <Tooltip key={kind} content={label}>
            {tile}
          </Tooltip>
        ) : (
          tile
        );
      })}
    </div>
  );
}
