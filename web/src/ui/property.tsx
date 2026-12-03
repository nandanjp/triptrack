import type { LucideIcon } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

/* A record's properties, Notion's way: a quiet label column on the left, values on
   the right, and no boxes until a value is hovered or focused. Use it in a dialog
   or a side panel for anything with a handful of fields. */

// The look of a value at rest: transparent, with a tint on hover and focus.
export const quietField =
  "min-h-7 w-full rounded-control bg-transparent px-1.5 py-1 text-sm outline-none transition-colors duration-100 placeholder:text-ink-tertiary hover:bg-tint-hover focus:bg-tint-hover";

export function PropertyList({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div className={cn("flex flex-col gap-1", className)} {...props} />;
}

export function Property({ icon: Icon, label, children }: { icon?: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <div className="flex h-7 w-28 shrink-0 items-center gap-1.5 text-sm text-ink-secondary sm:w-32">
        {Icon && <Icon className="size-4 text-ink-tertiary" />}
        <span className="truncate">{label}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">{children}</div>
    </div>
  );
}

export function QuietInput({ className, ...props }: ComponentPropsWithoutRef<"input">) {
  return <input className={cn(quietField, className)} {...props} />;
}
