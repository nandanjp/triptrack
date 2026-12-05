import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kujoforall/paper-ui";
import { cn } from "@kujoforall/paper-ui/lib/utils";

export type Option = { value: string; label: string };

/** The kit's select for a flat list of options, which is every select this app has. */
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
    // Radix keeps the empty string for "nothing chosen", so it is passed as undefined.
    <Select value={value === "" ? undefined : value} onValueChange={onValueChange}>
      <SelectTrigger aria-label={ariaLabel} className={cn(size === "sm" && "h-7", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
