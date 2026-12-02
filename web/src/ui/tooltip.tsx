import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

/* Tooltips invert: dark chip on light page. They are the one place the
   system raises contrast, because a tooltip must win instantly. */

export const TooltipProvider = TooltipPrimitive.Provider;
export const TooltipRoot = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({
    className,
    sideOffset = 6,
    ...props
}: ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>) {
    return (
        <TooltipPrimitive.Portal>
            <TooltipPrimitive.Content
                sideOffset={sideOffset}
                className={cn(
                    "z-50 bg-[#2f2f2f] dark:bg-[#373737] shadow-popover px-2 py-1 rounded-control",
                    "max-w-56 font-medium text-white/92 text-caption",
                    "data-[state=delayed-open]:animate-fade-in",
                    className,
                )}
                {...props}
            />
        </TooltipPrimitive.Portal>
    );
}

/** Convenience wrapper — the common case in one element. */
export function Tooltip({
    children,
    content,
    side = "top",
    shortcut,
    delayDuration = 400,
}: {
    children: ReactNode;
    content: ReactNode;
    side?: "top" | "right" | "bottom" | "left";
    shortcut?: string;
    delayDuration?: number;
}) {
    return (
        <TooltipRoot delayDuration={delayDuration}>
            <TooltipTrigger asChild>{children}</TooltipTrigger>
            <TooltipContent side={side}>
                {content}
                {shortcut && (
                    <span className="ml-1.5 text-white/50">{shortcut}</span>
                )}
            </TooltipContent>
        </TooltipRoot>
    );
}
