import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

/* Where an empty block asks for a link: one field that commits on Enter, and
   says why when what was pasted will not do. `check` returns that reason, or
   null for an address it accepts. */
export function AddressField({
  icon,
  placeholder,
  check,
  onCommit,
  autoFocus = true,
  className,
}: {
  icon?: ReactNode;
  placeholder: string;
  check: (url: string) => string | null;
  onCommit: (url: string) => void;
  autoFocus?: boolean;
  className?: string;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className={cn("flex flex-wrap items-center gap-2 rounded-surface bg-tint-hover px-4 py-3 text-sm", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const url = value.trim();
        const problem = check(url);
        if (problem === null) onCommit(url);
        else setError(problem);
      }}
    >
      {icon && <span className="text-ink-tertiary [&_svg]:size-4">{icon}</span>}
      <input
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(null);
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        aria-invalid={error !== null || undefined}
        className="h-8 min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-tertiary"
      />
      {error !== null && (
        <span role="alert" className="w-full text-danger">
          {error}
        </span>
      )}
    </form>
  );
}
