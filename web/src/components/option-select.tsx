import { Select } from "@/ui/select.tsx";
import { cn } from "@/lib/utils.ts";

export type Option = { value: string; label: string };

/**
 * The kit's select for a flat option list. It is the platform's own control
 * under the styling, so a phone opens its native picker.
 */
export function OptionSelect({
  value,
  onValueChange,
  options,
  placeholder,
  className,
  size = "default",
  "aria-label": ariaLabel,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: Option[];
  placeholder?: string;
  className?: string;
  size?: "sm" | "default";
  "aria-label"?: string;
}) {
  return (
    <Select value={value} onChange={(e) => onValueChange(e.target.value)} aria-label={ariaLabel} className={cn(size === "sm" && "h-7", className)}>
      {placeholder !== undefined && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Select>
  );
}
