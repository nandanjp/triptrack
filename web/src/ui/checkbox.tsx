import { Check } from "lucide-react";
import { cn } from "@/lib/utils.ts";

/* Notion's to-do box: a 16px square with a strong hairline that fills with accent
   when ticked. */
export function Checkbox({
  checked,
  onCheckedChange,
  className,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        // shrink-0: beside a long label in a flex row it would otherwise be squeezed narrow.
        "flex size-4 shrink-0 items-center justify-center rounded-[0.1875rem] transition-colors duration-100",
        checked ? "bg-accent text-accent-ink hover:bg-accent-hover" : "inset-shadow-field hover:bg-tint-hover",
        className,
      )}
    >
      {checked && <Check className="size-3" strokeWidth={3} />}
    </button>
  );
}
