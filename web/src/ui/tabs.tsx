import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

/* Views of one page, chosen from a row of words with a line under the chosen one.
   The line is one element that slides between them, so changing tab reads as
   moving along the row and not as one thing vanishing and another appearing. */

const Ctx = createContext<{ value: string; onChange: (value: string) => void } | null>(null);

export function Tabs({ value, onValueChange, children, className }: { value: string; onValueChange: (value: string) => void; children: ReactNode; className?: string }) {
  return (
    <Ctx.Provider value={{ value, onChange: onValueChange }}>
      <div className={className}>{children}</div>
    </Ctx.Provider>
  );
}

export function TabsList({ children, className }: { children: ReactNode; className?: string }) {
  const tabs = useContext(Ctx)!;
  const list = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<{ left: number; width: number }>();

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const place = () => {
      const chosen = el.querySelector<HTMLElement>("[aria-selected=true]");
      if (!chosen) return;
      setLine({ left: chosen.offsetLeft, width: chosen.offsetWidth });
      // A row too long for a phone scrolls sideways; the chosen tab must not be the part cut off.
      const right = chosen.offsetLeft + chosen.offsetWidth;
      if (chosen.offsetLeft < el.scrollLeft) el.scrollLeft = chosen.offsetLeft;
      else if (right > el.scrollLeft + el.clientWidth) el.scrollLeft = right - el.clientWidth;
    };
    place();
    // The row re-lays itself out when fonts load or the window narrows.
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
  }, [tabs.value]);

  return (
    <div ref={list} role="tablist" className={cn("relative flex gap-1 overflow-x-auto [scrollbar-width:none] shadow-[inset_0_-1px_0_var(--hairline)]", className)}>
      {children}
      {line && <span aria-hidden className="absolute bottom-0 h-0.5 rounded-full bg-accent transition-[left,width] duration-200 ease-out-notion" style={line} />}
    </div>
  );
}

export function TabsTrigger({ value, children }: { value: string; children: ReactNode }) {
  const tabs = useContext(Ctx)!;
  const chosen = tabs.value === value;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={chosen}
      onClick={() => tabs.onChange(value)}
      className={cn(
        "flex h-9 shrink-0 items-center gap-1.5 rounded-control px-2.5 text-sm font-medium transition-colors duration-100 [&_svg]:size-4",
        chosen ? "text-ink" : "text-ink-secondary hover:bg-tint-hover hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

/* Only the chosen view is mounted, and it fades up as it arrives. */
export function TabsContent({ value, children, className }: { value: string; children: ReactNode; className?: string }) {
  const tabs = useContext(Ctx)!;
  if (tabs.value !== value) return null;
  return (
    <div role="tabpanel" className={cn("animate-rise-in", className)}>
      {children}
    </div>
  );
}
