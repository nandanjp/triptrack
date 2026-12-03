import * as PopoverPrimitive from "@radix-ui/react-popover";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils.ts";

/* A panel anchored to the thing that opened it, for content richer than a menu: a
   calendar, a few fields. The same surface as a dropdown, without its padding, so
   what goes inside decides its own. */

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;
export const PopoverClose = PopoverPrimitive.Close;

export function PopoverContent({
    className,
    align = "start",
    sideOffset = 6,
    collisionPadding = 8,
    ...props
}: ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>) {
    return (
        <PopoverPrimitive.Portal>
            <PopoverPrimitive.Content
                align={align}
                sideOffset={sideOffset}
                collisionPadding={collisionPadding}
                className={cn(
                    "z-50 bg-surface-overlay shadow-popover rounded-overlay outline-none",
                    // Never larger than the room there is: a tall panel on a short screen
                    // scrolls inside itself rather than running off the edge.
                    "max-w-[calc(100vw-1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto overscroll-contain",
                    "data-[state=open]:animate-slide-in data-[state=closed]:animate-fade-out",
                    "origin-[--radix-popover-content-transform-origin]",
                    className,
                )}
                {...props}
            />
        </PopoverPrimitive.Portal>
    );
}
