import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils.ts";

/* Buttons are small (28–32px), lightly weighted and 4px-rounded. The
   loudest thing a Notion button ever does is fill with accent blue, and
   only one button per view earns that. Everything else is a tint. */

const buttonVariants = cva(
    [
        "inline-flex items-center justify-center gap-1.5 shrink-0",
        "rounded-control font-medium whitespace-nowrap select-none",
        "transition-[background-color,box-shadow,opacity] duration-100 ease-out-notion",
        "disabled:pointer-events-none disabled:text-ink-disabled disabled:shadow-none",
        "[&_svg]:shrink-0 [&_svg]:pointer-events-none",
    ],
    {
        variants: {
            variant: {
                /** The one loud option. Max one per view. */
                primary:
                    "bg-accent text-accent-ink hover:bg-accent-hover disabled:bg-tint-active disabled:text-ink-disabled",
                /** The workhorse: white, hairline ring, whisper of lift. */
                secondary:
                    "bg-surface text-ink shadow-xs hover:bg-tint-hover disabled:bg-surface",
                /** Invisible until hovered — toolbars, row actions. */
                ghost: "text-ink hover:bg-tint-hover",
                /** Pre-tinted, for a secondary action that needs weight. */
                subtle: "bg-tint-hover text-ink hover:bg-tint-active",
                danger: "bg-danger text-white hover:bg-danger-hover",
                "danger-ghost":
                    "text-danger hover:bg-danger-tint disabled:text-ink-disabled",
                link: "text-ink underline decoration-ink-tertiary underline-offset-2 hover:decoration-ink",
            },
            size: {
                /* A leading icon carries its own empty margin, so the left of the
                   button reads as roomier than the right. A little more on the right
                   evens the two out. Icon-only sizes are separate and unaffected. */
                sm: "h-7 px-2 text-sm [&_svg]:size-3.5 has-[>svg:first-child]:pr-2.5",
                md: "h-8 px-3 text-sm [&_svg]:size-4 has-[>svg:first-child]:pr-3.5",
                lg: "h-10 px-4 text-body [&_svg]:size-4 has-[>svg:first-child]:pr-5",
                icon: "size-8 [&_svg]:size-4",
                "icon-sm": "size-7 [&_svg]:size-3.5",
            },
        },
        defaultVariants: { variant: "secondary", size: "md" },
    },
);

export interface ButtonProps
    extends ComponentPropsWithoutRef<"button">,
        VariantProps<typeof buttonVariants> {
    /** Render as the single child element instead of a <button>. */
    asChild?: boolean;
}

export function Button({
    className,
    variant,
    size,
    asChild = false,
    ...props
}: ButtonProps) {
    const Comp = asChild ? Slot : "button";
    return (
        <Comp
            className={cn(buttonVariants({ variant, size }), className)}
            {...props}
        />
    );
}

export { buttonVariants };
