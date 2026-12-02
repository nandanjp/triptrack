import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils.ts";

/* A card is a hairline and a whisper of shadow. No heavy border, no
   drop shadow you can point at. The `interactive` variant is the only
   place depth animates — and it moves 1px, not 6. */

export interface CardProps extends ComponentPropsWithoutRef<"div"> {
    interactive?: boolean;
    /** Sit flush on a sunken surface with no lift of its own. */
    flat?: boolean;
}

export function Card({
    className,
    interactive,
    flat,
    ...props
}: CardProps) {
    return (
        <div
            className={cn(
                "bg-surface-raised rounded-surface overflow-hidden",
                flat
                    ? "border border-hairline"
                    : "shadow-sm",
                interactive && [
                    "transition-[box-shadow,transform] duration-150 ease-out-notion",
                    "hover:shadow-md hover:-translate-y-px cursor-pointer",
                    "active:translate-y-0 active:shadow-sm",
                ],
                className,
            )}
            {...props}
        />
    );
}

export function CardHeader({
    className,
    ...props
}: ComponentPropsWithoutRef<"div">) {
    return <div className={cn("px-4 pt-4 pb-0", className)} {...props} />;
}

export function CardTitle({
    className,
    ...props
}: ComponentPropsWithoutRef<"h3">) {
    return (
        <h3
            className={cn("font-semibold text-ink text-h3 my-0", className)}
            {...props}
        />
    );
}

export function CardDescription({
    className,
    ...props
}: ComponentPropsWithoutRef<"p">) {
    return (
        <p
            className={cn("mt-1 text-ink-secondary text-sm", className)}
            {...props}
        />
    );
}

export function CardContent({
    className,
    ...props
}: ComponentPropsWithoutRef<"div">) {
    return <div className={cn("p-4", className)} {...props} />;
}

export function CardFooter({
    className,
    ...props
}: ComponentPropsWithoutRef<"div">) {
    return (
        <div
            className={cn(
                "flex items-center gap-2 px-4 py-3 border-hairline border-t",
                className,
            )}
            {...props}
        />
    );
}
