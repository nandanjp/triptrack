import type { CSSProperties } from "react";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { type TagColor, tagColorFor } from "@kujoforall/paper-ui";

const SIZES = { sm: "size-5 text-[0.625rem]", md: "size-7 text-caption", lg: "size-9 text-sm" } as const;

/* A person, as their initial on one of the nine tag colours. The colour comes from
   the name, so someone is the same colour on every screen without anyone choosing
   it. */
export function Avatar({ name, color, size = "md", className, style }: { name: string; color?: TagColor; size?: keyof typeof SIZES; className?: string; style?: CSSProperties }) {
  const tone = color ?? tagColorFor(name);
  return (
    <span
      title={name}
      className={cn("flex shrink-0 items-center justify-center rounded-full font-semibold uppercase shadow-[0_0_0_2px_var(--surface)]", SIZES[size], className)}
      style={{ backgroundColor: `var(--tag-${tone}-bg)`, color: `var(--tag-${tone}-ink)`, ...style }}
    >
      {name.trim().charAt(0) || "?"}
    </span>
  );
}

/* Several people overlapped, and a count for the ones that did not fit. */
export function AvatarStack({ names, max = 5, size = "md" }: { names: string[]; max?: number; size?: keyof typeof SIZES }) {
  const shown = names.slice(0, max);
  return (
    <span className="flex items-center">
      <span className="flex -space-x-1.5">
        {shown.map((name, i) => (
          <Avatar key={`${name}-${i}`} name={name} size={size} />
        ))}
      </span>
      {names.length > max && <span className="ml-1.5 text-caption text-ink-tertiary">+{names.length - max}</span>}
    </span>
  );
}
