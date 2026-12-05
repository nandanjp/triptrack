import { cn } from "@kujoforall/paper-ui/lib/utils";

/** The app's mark: a T on the accent, and the name beside it unless `markOnly`. One drawing, wherever the app names itself. */
export function Wordmark({ markOnly = false, className }: { markOnly?: boolean; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-control bg-accent-solid text-sm font-bold text-accent-ink">
        T
      </span>
      {markOnly ? <span className="sr-only">triptrack</span> : <span className="truncate font-semibold">triptrack</span>}
    </span>
  );
}
