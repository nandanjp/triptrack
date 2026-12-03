import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import { fieldBase } from "@/ui/input.tsx";
import { cn } from "@/lib/utils.ts";

/* Pick one of a list, in a form. The trigger is the same sunken well as Input and
   the list is the same surface as a menu, so it belongs to both. For a value shown
   as plain text or a badge that opens a list when pressed, see SelectMenu.

   An option's value cannot be the empty string: Radix keeps that for "nothing
   chosen". Give "none" a name of its own. */

export const Select = SelectPrimitive.Root;
export const SelectGroup = SelectPrimitive.Group;
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({
    className,
    children,
    ...props
}: ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>) {
    return (
        <SelectPrimitive.Trigger
            className={cn(
                fieldBase,
                "flex h-8 items-center justify-between gap-2 text-left text-sm cursor-pointer",
                "data-[placeholder]:text-ink-tertiary",
                "data-[state=open]:bg-surface data-[state=open]:shadow-[inset_0_0_0_1px_var(--accent),0_0_0_3px_var(--accent-tint)]",
                "[&>span]:min-w-0 [&>span]:truncate",
                className,
            )}
            {...props}
        >
            {children}
            <SelectPrimitive.Icon asChild>
                <ChevronDown className="size-4 shrink-0 text-ink-tertiary" />
            </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
    );
}

export function SelectContent({
    className,
    children,
    sideOffset = 6,
    ...props
}: ComponentPropsWithoutRef<typeof SelectPrimitive.Content>) {
    return (
        <SelectPrimitive.Portal>
            {/* Always a popper under the trigger. Radix's other mode lays the list
                over the trigger to line the chosen item up with it, which jumps
                about as the choice changes. */}
            <SelectPrimitive.Content
                position="popper"
                sideOffset={sideOffset}
                collisionPadding={8}
                className={cn(
                    "z-50 overflow-hidden bg-surface-overlay shadow-popover rounded-overlay",
                    "min-w-[max(var(--radix-select-trigger-width),8rem)] max-h-[min(var(--radix-select-content-available-height),20rem)]",
                    "data-[state=open]:animate-slide-in data-[state=closed]:animate-fade-out",
                    "origin-[--radix-select-content-transform-origin]",
                    className,
                )}
                {...props}
            >
                <SelectPrimitive.Viewport className="p-1.5">{children}</SelectPrimitive.Viewport>
            </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
    );
}

export function SelectItem({
    className,
    children,
    ...props
}: ComponentPropsWithoutRef<typeof SelectPrimitive.Item>) {
    return (
        <SelectPrimitive.Item
            className={cn(
                "relative flex items-center gap-2 cursor-default select-none",
                "min-h-7 py-1 pr-8 pl-2 rounded-control text-sm text-ink outline-none",
                "transition-colors duration-75",
                "data-[highlighted]:bg-tint-hover",
                "data-[disabled]:pointer-events-none data-[disabled]:text-ink-disabled",
                className,
            )}
            {...props}
        >
            <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
            <span className="right-2 absolute flex justify-center items-center size-4">
                <SelectPrimitive.ItemIndicator>
                    <Check className="size-4 text-ink-secondary" />
                </SelectPrimitive.ItemIndicator>
            </span>
        </SelectPrimitive.Item>
    );
}

export function SelectLabel({
    className,
    ...props
}: ComponentPropsWithoutRef<typeof SelectPrimitive.Label>) {
    return (
        <SelectPrimitive.Label
            className={cn("px-2 pt-1.5 pb-1 font-medium text-ink-tertiary text-caption", className)}
            {...props}
        />
    );
}

export function SelectSeparator({
    className,
    ...props
}: ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>) {
    return (
        <SelectPrimitive.Separator
            className={cn("-mx-1.5 my-1.5 bg-hairline h-px", className)}
            {...props}
        />
    );
}
