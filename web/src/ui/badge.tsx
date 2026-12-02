import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils.ts";

/* ────────────────────────────────────────────────────────────────────────
   The nine.

   This is the highest-leverage idea borrowed from Notion: there is no
   colour picker. Nine desaturated pairs, each a tinted background with
   same-hue ink. Because every pair is pre-harmonised at low chroma, a
   board with forty tags on it still reads calm — and a user cannot
   produce an ugly combination, because they cannot produce an arbitrary
   one. Resist adding a tenth.
   ──────────────────────────────────────────────────────────────────────── */

export const TAG_COLORS = [
    "gray",
    "brown",
    "orange",
    "yellow",
    "green",
    "blue",
    "purple",
    "pink",
    "red",
] as const;

export type TagColor = (typeof TAG_COLORS)[number];

const badgeVariants = cva(
    "inline-flex items-center gap-1 rounded-[0.1875rem] font-medium whitespace-nowrap [&_svg]:size-3 [&_svg]:shrink-0",
    {
        variants: {
            color: {
                gray: "bg-tag-gray-bg text-tag-gray-ink",
                brown: "bg-tag-brown-bg text-tag-brown-ink",
                orange: "bg-tag-orange-bg text-tag-orange-ink",
                yellow: "bg-tag-yellow-bg text-tag-yellow-ink",
                green: "bg-tag-green-bg text-tag-green-ink",
                blue: "bg-tag-blue-bg text-tag-blue-ink",
                purple: "bg-tag-purple-bg text-tag-purple-ink",
                pink: "bg-tag-pink-bg text-tag-pink-ink",
                red: "bg-tag-red-bg text-tag-red-ink",
            },
            size: {
                sm: "h-4.5 px-1.5 text-[0.6875rem]",
                md: "h-5 px-2 text-caption",
            },
        },
        defaultVariants: { color: "gray", size: "md" },
    },
);

export interface BadgeProps
    extends Omit<ComponentPropsWithoutRef<"span">, "color">,
        VariantProps<typeof badgeVariants> {}

export function Badge({ className, color, size, ...props }: BadgeProps) {
    return (
        <span
            className={cn(badgeVariants({ color, size }), className)}
            {...props}
        />
    );
}

/**
 * Deterministically maps any string to one of the nine. Use it for tags,
 * owners, labels — anything user-generated that needs a stable colour
 * without anyone choosing one.
 */
export function tagColorFor(value: string): TagColor {
    let hash = 0;
    for (let i = 0; i < value.length; i++) {
        hash = (hash << 5) - hash + value.charCodeAt(i);
        hash |= 0;
    }
    return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]!;
}

export { badgeVariants };
