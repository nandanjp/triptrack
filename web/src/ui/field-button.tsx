import { X, type LucideIcon } from "lucide-react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { fieldBase } from "@/ui/input.tsx";
import { cn } from "@/lib/utils.ts";

export interface FieldButtonProps extends Omit<ComponentPropsWithRef<"button">, "children"> {
    icon?: LucideIcon;
    /** What is chosen. Nothing, and the placeholder shows in its place. */
    children?: ReactNode;
    placeholder?: string;
    /** Supplying this adds the cross that empties the field. */
    onClear?: () => void;
    clearLabel?: string;
    invalid?: boolean;
}

/* A field you press rather than type in: what a picker shows at rest. It is the
   same sunken well as Input, so a row of both reads as one form. The cross sits
   beside the button, not inside it, because a button cannot hold a button. */
export function FieldButton({
    icon: Icon,
    children,
    placeholder,
    onClear,
    clearLabel = "Clear",
    invalid,
    className,
    disabled,
    ...props
}: FieldButtonProps) {
    const empty = children === undefined || children === null || children === "";
    const clearable = onClear !== undefined && !empty && !disabled;

    return (
        <span className={cn("relative block w-full", className)}>
            <button
                type="button"
                disabled={disabled}
                aria-invalid={invalid || undefined}
                {...props}
                className={cn(
                    fieldBase,
                    "flex h-8 items-center gap-2 text-left text-sm cursor-pointer",
                    // Open, it looks the way a focused input does.
                    "data-[state=open]:bg-surface data-[state=open]:shadow-[inset_0_0_0_1px_var(--accent),0_0_0_3px_var(--accent-tint)]",
                    clearable && "pr-8",
                )}
            >
                {Icon !== undefined && <Icon className="size-4 shrink-0 text-ink-tertiary" />}
                <span className={cn("min-w-0 flex-1 truncate", empty && "text-ink-tertiary")}>
                    {empty ? placeholder : children}
                </span>
            </button>
            {clearable && (
                <button
                    type="button"
                    aria-label={clearLabel}
                    onClick={onClear}
                    className="absolute top-1/2 right-1 flex size-6 -translate-y-1/2 items-center justify-center rounded-control text-ink-tertiary transition-colors duration-100 hover:bg-tint-active hover:text-ink"
                >
                    <X className="size-3.5" />
                </button>
            )}
        </span>
    );
}
