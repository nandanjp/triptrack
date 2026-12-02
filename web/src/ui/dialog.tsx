import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import { finePointer } from "@/lib/pointer.ts";
import { cn } from "@/lib/utils.ts";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogPortal = DialogPrimitive.Portal;

/* The scrim is light — 32%, not 60%. The page behind stays legible, so
   a dialog reads as a layer rather than a mode switch. */
export function DialogOverlay({
    className,
    ...props
}: ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>) {
    return (
        <DialogPrimitive.Overlay
            className={cn(
                "z-50 fixed inset-0 bg-black/32",
                "data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out",
                className,
            )}
            {...props}
        />
    );
}

export interface DialogContentProps
    extends ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
    showClose?: boolean;
}

/* On a phone a dialog is a sheet that rises from the bottom edge, full width. Centred
   in the window it jumped when the keyboard opened, because the window's height
   changed under it; anchored to the bottom it has nowhere to jump to. Its height is
   measured in dvh, which follows the browser's bars as they come and go, and its
   scrolling is kept from carrying on into the page behind (overscroll-contain).

   Opening a dialog does not put the cursor in its first field on a touch screen:
   that would bring the keyboard up over a form nobody has looked at yet. */
export function DialogContent({
    className,
    children,
    showClose = true,
    onOpenAutoFocus,
    ...props
}: DialogContentProps) {
    return (
        <DialogPortal>
            <DialogOverlay />
            <DialogPrimitive.Content
                onOpenAutoFocus={(event) => {
                    onOpenAutoFocus?.(event);
                    if (event.defaultPrevented || finePointer()) return;
                    event.preventDefault();
                    (event.currentTarget as HTMLElement).focus({ preventScroll: true });
                }}
                className={cn(
                    "z-50 fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
                    "w-[calc(100vw-2rem)] max-w-lg max-h-[85dvh] overflow-y-auto overscroll-contain outline-none",
                    "max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:translate-x-0 max-sm:translate-y-0",
                    "max-sm:w-full max-sm:max-w-none max-sm:max-h-[92dvh] max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)]",
                    "bg-surface-overlay shadow-dialog rounded-overlay",
                    "data-[state=open]:animate-scale-in data-[state=closed]:animate-scale-out",
                    className,
                )}
                {...props}
            >
                {children}
                {showClose && (
                    <DialogPrimitive.Close
                        className={cn(
                            "top-3 right-3 absolute inline-flex justify-center items-center",
                            "rounded-control size-7 text-ink-tertiary hover:text-ink",
                            "hover:bg-tint-hover transition-colors duration-100",
                        )}
                        aria-label="Close"
                    >
                        <X className="size-4" />
                    </DialogPrimitive.Close>
                )}
            </DialogPrimitive.Content>
        </DialogPortal>
    );
}

export function DialogHeader({
    className,
    ...props
}: ComponentPropsWithoutRef<"div">) {
    return <div className={cn("px-5 pt-5 pb-0 pr-12", className)} {...props} />;
}

export function DialogTitle({
    className,
    ...props
}: ComponentPropsWithoutRef<typeof DialogPrimitive.Title>) {
    return (
        <DialogPrimitive.Title
            className={cn("font-semibold text-ink text-h3", className)}
            {...props}
        />
    );
}

export function DialogDescription({
    className,
    ...props
}: ComponentPropsWithoutRef<typeof DialogPrimitive.Description>) {
    return (
        <DialogPrimitive.Description
            className={cn("mt-1.5 text-ink-secondary text-sm", className)}
            {...props}
        />
    );
}

export function DialogBody({
    className,
    ...props
}: ComponentPropsWithoutRef<"div">) {
    return <div className={cn("px-5 py-4", className)} {...props} />;
}

export function DialogFooter({
    className,
    ...props
}: ComponentPropsWithoutRef<"div">) {
    return (
        <div
            className={cn(
                "flex justify-end items-center gap-2 px-5 py-3.5 border-hairline border-t",
                className,
            )}
            {...props}
        />
    );
}
