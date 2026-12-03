import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CornerDownLeft, Search, type LucideIcon } from "lucide-react";
import { Fragment, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { rankEntries, type SpotlightEntry } from "@/lib/spotlight.ts";
import { cn } from "@/lib/utils.ts";

/** The kit's Kbd, which this app has no other use for. */
function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex justify-center items-center bg-surface shadow-xs px-1.5 rounded-[3px] min-w-5 h-5 font-sans font-medium text-ink-secondary text-caption">{children}</kbd>;
}

export type SpotlightItem = SpotlightEntry & { icon?: LucideIcon };

/** Whether the platform's own shortcut modifier is ⌘ rather than Ctrl. */
const mac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * ⌘K (Ctrl+K elsewhere) from anywhere on the page calls `toggle`. Kept apart from
 * the Spotlight so the owner decides what the shortcut opens and when.
 */
export function useSpotlightShortcut(toggle: () => void): void {
  const latest = useRef(toggle);
  latest.current = toggle;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        latest.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** The label with the typed letters picked out. */
function Marked({ text, hits }: { text: string; hits: number[] }) {
  if (hits.length === 0) return <>{text}</>;
  const at = new Set(hits);
  const runs: { text: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const hit = at.has(i);
    const last = runs.at(-1);
    if (last && last.hit === hit) last.text += text[i];
    else runs.push({ text: text[i]!, hit });
  }
  return (
    <>
      {runs.map((run, i) =>
        run.hit ? (
          <mark key={i} className="bg-transparent font-semibold text-ink underline decoration-accent/50 underline-offset-2">
            {run.text}
          </mark>
        ) : (
          <Fragment key={i}>{run.text}</Fragment>
        ),
      )}
    </>
  );
}

/* Jump anywhere by typing: a search field over every place the owner lists, best
   match first. The keyboard never leaves the field — the arrows move the highlight,
   Enter goes, Escape closes — so a page is a few keystrokes away.

   With nothing typed it lists the entries as given, under their groups, so the
   owner decides what is offered first (the current page's neighbours, say). Once
   something is typed it is one ranked list, each entry's group shown beside it. */
export function Spotlight({
  open,
  onOpenChange,
  items,
  onPick,
  placeholder = "Search…",
  empty = "Nothing matches",
  title = "Go to",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: SpotlightItem[];
  onPick: (item: SpotlightItem) => void;
  placeholder?: string;
  /** Shown in place of results when nothing matches. */
  empty?: ReactNode;
  /** Read out to assistive technology; not shown. */
  title?: string;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();

  // Every opening starts afresh.
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setIndex(0);
  }, [open]);

  const results = useMemo(() => rankEntries(items, query), [items, query]);
  const browsing = query.trim() === "";
  const active = Math.min(index, Math.max(results.length - 1, 0));

  // The keyboard moves the highlight, so the list follows it out of view.
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const pick = (item: SpotlightItem | undefined) => {
    if (item === undefined) return;
    onOpenChange(false);
    onPick(item);
  };

  const move = (by: number) => {
    if (results.length === 0) return;
    setIndex((active + by + results.length) % results.length);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="z-50 fixed inset-0 bg-black/32 data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            "z-50 fixed top-[12dvh] left-1/2 -translate-x-1/2 flex flex-col",
            "w-[calc(100vw-2rem)] max-w-xl max-h-[min(30rem,76dvh)] overflow-hidden outline-none",
            "bg-surface-overlay shadow-dialog rounded-overlay",
            "data-[state=open]:animate-scale-in data-[state=closed]:animate-scale-out",
          )}
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          <div className="flex items-center gap-2.5 shadow-[inset_0_-1px_0_var(--hairline)] px-4 h-12 shrink-0">
            <Search className="size-4 text-ink-tertiary shrink-0" />
            <input
              autoFocus
              role="combobox"
              aria-expanded
              aria-controls={`${id}-list`}
              aria-activedescendant={results.length > 0 ? `${id}-${active}` : undefined}
              aria-autocomplete="list"
              value={query}
              placeholder={placeholder}
              onChange={(e) => {
                setQuery(e.target.value);
                setIndex(0);
              }}
              onKeyDown={(e) => {
                const ctrl = e.ctrlKey && !e.metaKey;
                if (e.key === "ArrowDown" || (ctrl && e.key === "n")) {
                  e.preventDefault();
                  move(1);
                } else if (e.key === "ArrowUp" || (ctrl && e.key === "p")) {
                  e.preventDefault();
                  move(-1);
                } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  pick(results[active]?.item);
                }
              }}
              className="flex-1 bg-transparent min-w-0 text-ink placeholder:text-ink-tertiary outline-none"
            />
          </div>

          <div ref={list} id={`${id}-list`} role="listbox" aria-label={title} className="flex-1 p-1.5 min-h-0 overflow-y-auto overscroll-contain">
            {results.length === 0 && <p className="px-3 py-6 text-ink-tertiary text-sm text-center">{empty}</p>}
            {results.map(({ item, hits }, i) => {
              const heading = browsing && item.group !== undefined && item.group !== results[i - 1]?.item.group;
              const Icon = item.icon;
              return (
                <Fragment key={item.key}>
                  {heading && <div className="px-2 pt-2.5 pb-1 font-medium text-caption text-ink-tertiary first:pt-1">{item.group}</div>}
                  <div
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    // Movement, not entry: a list scrolled under a still pointer keeps the keyboard's pick.
                    onPointerMove={() => i !== active && setIndex(i)}
                    onClick={() => pick(item)}
                    className={cn("flex items-center gap-2.5 px-2 rounded-control h-9 text-sm cursor-pointer select-none", i === active && "bg-tint-hover")}
                  >
                    {Icon && <Icon className="size-4 text-ink-secondary shrink-0" />}
                    <span className="min-w-0 text-ink truncate">
                      <Marked text={item.label} hits={hits} />
                    </span>
                    {(item.hint ?? (!browsing ? item.group : undefined)) && <span className="min-w-0 text-ink-tertiary truncate">{item.hint ?? item.group}</span>}
                    {i === active && <CornerDownLeft className="ml-auto size-3.5 text-ink-tertiary shrink-0" />}
                  </div>
                </Fragment>
              );
            })}
          </div>

          <div className="max-sm:hidden flex items-center gap-4 shadow-[inset_0_1px_0_var(--hairline)] px-4 h-9 text-caption text-ink-tertiary shrink-0">
            <span className="flex items-center gap-1">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd>
              to move
            </span>
            <span className="flex items-center gap-1">
              <Kbd>↵</Kbd>
              to open
            </span>
            <span className="flex items-center gap-1">
              <Kbd>esc</Kbd>
              to close
            </span>
            <span className="flex items-center gap-1 ml-auto">
              <Kbd>{mac() ? "⌘" : "Ctrl"}</Kbd>
              <Kbd>K</Kbd>
              anywhere
            </span>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
