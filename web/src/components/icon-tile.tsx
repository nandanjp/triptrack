import type { LucideIcon } from "lucide-react";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { type TagColor } from "@kujoforall/paper-ui";

const SIZES = { sm: "size-6 rounded-[0.3125rem] [&_svg]:size-3.5", md: "size-9 rounded-surface [&_svg]:size-[1.125rem]", lg: "size-12 rounded-overlay [&_svg]:size-6" } as const;

/* An icon on a square of one of the nine tag colours: the thing that tells a stay
   from a train from a dinner at a glance, before any word is read. */
export function IconTile({ icon: Icon, color, size = "md", className }: { icon: LucideIcon; color: TagColor; size?: keyof typeof SIZES; className?: string }) {
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center", SIZES[size], className)} style={{ backgroundColor: `var(--tag-${color}-bg)`, color: `var(--tag-${color}-ink)` }}>
      <Icon />
    </span>
  );
}
