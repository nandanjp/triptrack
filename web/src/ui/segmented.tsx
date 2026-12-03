import { cn } from "@/lib/utils.ts";

/* Two or three views of one thing, chosen like tabs: a sunken track with the
   chosen one raised on it. For switching what a panel shows, not for
   navigation between pages. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  /** What is being switched, for screen readers. */
  label: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("flex gap-1 rounded-control bg-tint-hover p-0.5", className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-7 flex-1 rounded-[3px] px-3 text-sm font-medium transition-colors duration-100 disabled:text-ink-disabled",
            value === option.value ? "bg-surface-overlay text-ink shadow-xs" : "text-ink-secondary hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
