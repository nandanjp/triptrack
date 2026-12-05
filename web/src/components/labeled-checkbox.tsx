import type { ReactNode } from "react";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { Checkbox } from "@kujoforall/paper-ui";

/**
 * The kit's Checkbox is the box alone. These appear in groups — who was there,
 * who a cost is split between — where the whole row should be a hit target, so
 * the label wraps it.
 */
export function LabeledCheckbox({ checked, onCheckedChange, children, className }: { checked: boolean; onCheckedChange: (checked: boolean) => void; children?: ReactNode; className?: string }) {
  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-2 rounded-control px-1.5 py-1 text-sm transition-colors duration-100 hover:bg-tint-hover", className)}>
      <Checkbox checked={checked} onCheckedChange={onCheckedChange} />
      {children}
    </label>
  );
}
