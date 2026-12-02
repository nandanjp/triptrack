import { ChevronDown } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils.ts";

/* A native select dressed as a field. The browser's own arrow sits flush against the
   edge and cannot be padded, so it is hidden and one is drawn where it belongs. */
export function Select({ className, children, ...props }: ComponentPropsWithoutRef<"select">) {
  return (
    <div className="relative">
      <select
        className={cn(
          "h-8 w-full appearance-none rounded-control bg-tint-hover pr-8 pl-2.5 text-sm text-ink",
          "shadow-[inset_0_0_0_1px_transparent] transition-[background-color,box-shadow] duration-100 ease-out-notion",
          "hover:bg-tint-active focus:bg-surface focus:shadow-[inset_0_0_0_1px_var(--accent),0_0_0_3px_var(--accent-tint)] focus:outline-none",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-ink-tertiary" />
    </div>
  );
}
