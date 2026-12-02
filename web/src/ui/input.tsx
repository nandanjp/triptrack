import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

/* Fields read as sunken, not outlined: a soft inset well rather than a
   hard 1px box. On focus the well lifts to white and gains the accent
   ring, so the active field is the brightest thing on the row. */

const fieldBase = [
    "w-full rounded-control bg-tint-hover px-2.5 text-ink",
    "placeholder:text-ink-tertiary",
    "shadow-[inset_0_0_0_1px_transparent]",
    "transition-[background-color,box-shadow] duration-100 ease-out-notion",
    "hover:bg-tint-active",
    "focus:bg-surface focus:outline-none",
    "focus:shadow-[inset_0_0_0_1px_var(--accent),0_0_0_3px_var(--accent-tint)]",
    "disabled:text-ink-disabled disabled:hover:bg-tint-hover disabled:cursor-not-allowed",
    "aria-[invalid=true]:shadow-[inset_0_0_0_1px_var(--danger)]",
];

export function Input({
    className,
    type = "text",
    ...props
}: ComponentPropsWithoutRef<"input">) {
    return (
        <input
            type={type}
            className={cn(fieldBase, "h-8 text-sm", className)}
            {...props}
        />
    );
}

export function Textarea({
    className,
    rows = 4,
    ...props
}: ComponentPropsWithoutRef<"textarea">) {
    return (
        <textarea
            rows={rows}
            className={cn(fieldBase, "py-2 text-sm resize-y", className)}
            {...props}
        />
    );
}

export function Label({
    className,
    ...props
}: ComponentPropsWithoutRef<"label">) {
    return (
        <label
            className={cn(
                "block mb-1.5 font-medium text-ink-secondary text-caption",
                className,
            )}
            {...props}
        />
    );
}

/** Label + control + hint/error, with the spacing already correct. */
export function Field({
    label,
    hint,
    error,
    htmlFor,
    children,
    className,
}: {
    label?: string;
    hint?: string;
    error?: string;
    htmlFor?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn("w-full", className)}>
            {label && <Label htmlFor={htmlFor}>{label}</Label>}
            {children}
            {(error || hint) && (
                <p
                    className={cn(
                        "mt-1.5 text-caption",
                        error ? "text-danger" : "text-ink-tertiary",
                    )}
                >
                    {error ?? hint}
                </p>
            )}
        </div>
    );
}

export { fieldBase };
