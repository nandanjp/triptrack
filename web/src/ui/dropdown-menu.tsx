import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { Check, ChevronRight } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils.ts";

/* The archetypal Notion surface: 6px padding, 4px-radius rows, 28px
   tall, hover = tint. The shadow's 1px ambient ring is what keeps this
   crisp when it opens over a white page. */

export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
export const DropdownMenuGroup = DropdownMenuPrimitive.Group;
export const DropdownMenuSub = DropdownMenuPrimitive.Sub;
export const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;

const surfaceClasses = [
    "z-50 min-w-[11rem] overflow-hidden p-1.5",
    "bg-surface-overlay shadow-popover rounded-overlay",
    "data-[state=open]:animate-slide-in data-[state=closed]:animate-fade-out",
    "origin-[--radix-dropdown-menu-content-transform-origin]",
];

const itemClasses = [
    "relative flex items-center gap-2 cursor-default select-none",
    "h-7 px-2 rounded-control text-sm text-ink outline-none",
    "transition-colors duration-75",
    "data-[highlighted]:bg-tint-hover",
    "data-[disabled]:pointer-events-none data-[disabled]:text-ink-disabled",
    "[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-ink-tertiary",
];

export function DropdownMenuContent({
    className,
    sideOffset = 6,
    ...props
}: ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>) {
    return (
        <DropdownMenuPrimitive.Portal>
            <DropdownMenuPrimitive.Content
                sideOffset={sideOffset}
                className={cn(surfaceClasses, className)}
                {...props}
            />
        </DropdownMenuPrimitive.Portal>
    );
}

export interface DropdownMenuItemProps
    extends ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item> {
    danger?: boolean;
}

export function DropdownMenuItem({
    className,
    danger,
    ...props
}: DropdownMenuItemProps) {
    return (
        <DropdownMenuPrimitive.Item
            className={cn(
                itemClasses,
                danger &&
                    "text-danger data-[highlighted]:bg-danger-tint [&_svg]:text-danger",
                className,
            )}
            {...props}
        />
    );
}

export function DropdownMenuCheckboxItem({
    className,
    children,
    ...props
}: ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem>) {
    return (
        <DropdownMenuPrimitive.CheckboxItem
            className={cn(itemClasses, "pl-7", className)}
            {...props}
        >
            <span className="left-2 absolute flex justify-center items-center size-4">
                <DropdownMenuPrimitive.ItemIndicator>
                    <Check className="size-3.5 !text-ink" />
                </DropdownMenuPrimitive.ItemIndicator>
            </span>
            {children}
        </DropdownMenuPrimitive.CheckboxItem>
    );
}

export function DropdownMenuRadioItem({
    className,
    children,
    ...props
}: ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.RadioItem>) {
    return (
        <DropdownMenuPrimitive.RadioItem
            className={cn(itemClasses, "pl-7", className)}
            {...props}
        >
            <span className="left-2 absolute flex justify-center items-center size-4">
                <DropdownMenuPrimitive.ItemIndicator>
                    <span className="bg-ink rounded-full size-1.5" />
                </DropdownMenuPrimitive.ItemIndicator>
            </span>
            {children}
        </DropdownMenuPrimitive.RadioItem>
    );
}

export function DropdownMenuLabel({
    className,
    ...props
}: ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label>) {
    return (
        <DropdownMenuPrimitive.Label
            className={cn(
                "px-2 pt-1.5 pb-1 font-medium text-ink-tertiary text-caption",
                className,
            )}
            {...props}
        />
    );
}

export function DropdownMenuSeparator({
    className,
    ...props
}: ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Separator>) {
    return (
        <DropdownMenuPrimitive.Separator
            className={cn("-mx-1.5 my-1.5 bg-hairline h-px", className)}
            {...props}
        />
    );
}

export function DropdownMenuShortcut({
    className,
    ...props
}: ComponentPropsWithoutRef<"span">) {
    return (
        <span
            className={cn(
                "ml-auto pl-4 text-ink-tertiary text-caption tracking-wide",
                className,
            )}
            {...props}
        />
    );
}

export function DropdownMenuSubTrigger({
    className,
    children,
    ...props
}: ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubTrigger>) {
    return (
        <DropdownMenuPrimitive.SubTrigger
            className={cn(itemClasses, "data-[state=open]:bg-tint-hover", className)}
            {...props}
        >
            {children}
            <ChevronRight className="ml-auto size-3.5" />
        </DropdownMenuPrimitive.SubTrigger>
    );
}

export function DropdownMenuSubContent({
    className,
    ...props
}: ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubContent>) {
    return (
        <DropdownMenuPrimitive.Portal>
            <DropdownMenuPrimitive.SubContent
                className={cn(surfaceClasses, className)}
                {...props}
            />
        </DropdownMenuPrimitive.Portal>
    );
}
