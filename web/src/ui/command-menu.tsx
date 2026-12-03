import { useEffect, useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils.ts";

export type Command = { key: string; label: string; hint?: string; icon: LucideIcon };

const HEIGHT = 320;

/* A list of commands anchored to a point on screen, usually the text caret: the "/"
   menu. It never takes focus. Whatever is being typed in keeps the keyboard and
   drives the highlight, so the owner holds `index`, moves it on the arrow keys and
   calls `onPick` on Enter. `caretRect()` in lib/rich-text-dom gives the anchor.

   Filtering is the owner's too: pass the commands that match what was typed. */
export function CommandMenu({
  rect,
  commands,
  index,
  onPick,
  title,
}: {
  rect: DOMRect;
  commands: Command[];
  index: number;
  onPick: (command: Command) => void;
  title?: string;
}) {
  const list = useRef<HTMLDivElement>(null);
  // The keyboard moves the highlight, so the list follows it out of view.
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [index]);

  // Opens upward when there is no room below.
  const above = rect.bottom + HEIGHT > window.innerHeight;
  return (
    <div
      ref={list}
      role="listbox"
      aria-label={title ?? "Commands"}
      style={{ left: rect.left, ...(above ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }) }}
      className="fixed z-50 max-h-80 w-72 animate-slide-in overflow-y-auto rounded-overlay bg-surface-overlay p-1.5 shadow-popover"
      // Keeps the caret where it is when an entry is clicked.
      onMouseDown={(e) => e.preventDefault()}
    >
      {title && <div className="px-2 pt-1.5 pb-1 text-caption font-medium text-ink-tertiary">{title}</div>}
      {commands.map((command, i) => (
        <button
          key={command.key}
          type="button"
          role="option"
          aria-selected={i === index}
          onClick={() => onPick(command)}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-left transition-colors duration-75",
            i === index && "bg-tint-hover",
          )}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-surface shadow-xs">
            <command.icon className="size-4 text-ink-secondary" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm">{command.label}</span>
            {command.hint && <span className="block truncate text-caption text-ink-tertiary">{command.hint}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
