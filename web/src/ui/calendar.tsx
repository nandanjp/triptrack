import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, type ComponentProps } from "react";
import { DayPicker, type DayButton } from "react-day-picker";
import { cn } from "@/lib/utils.ts";

/* A month of days, on react-day-picker: it supplies the grid, the keyboard and the
   screen-reader labels; everything visible is here. Its own stylesheet is not
   imported, so every part it draws has a class below.

   The week starts on Monday. Pass `weekStartsOn={0}` for Sunday. */
export function Calendar({ className, classNames, components, ...props }: ComponentProps<typeof DayPicker>) {
    return (
        <DayPicker
            showOutsideDays
            // Always six rows, so the panel does not change height from month to month.
            fixedWeeks
            weekStartsOn={1}
            className={cn("relative w-fit p-3 select-none", className)}
            classNames={{
                months: "flex flex-col gap-4 sm:flex-row",
                month: "flex flex-col gap-2",
                month_caption: "flex h-7 items-center justify-center px-8",
                caption_label: "text-sm font-medium text-ink",
                // Laid over the caption row; the buttons take the clicks, the gap between them does not.
                nav: "absolute inset-x-3 top-3 flex h-7 items-center justify-between pointer-events-none",
                button_previous: NAV_BUTTON,
                button_next: NAV_BUTTON,
                month_grid: "border-collapse",
                weekday: "size-8 p-0 text-caption font-normal text-ink-tertiary",
                day: "size-8 p-0 text-center",
                range_start: "rounded-l-control bg-accent-tint",
                range_middle: "bg-accent-tint",
                range_end: "rounded-r-control bg-accent-tint",
                hidden: "invisible",
                ...classNames,
            }}
            components={{
                Chevron: ({ orientation, className: chevronClass }) =>
                    orientation === "left" ? (
                        <ChevronLeft className={cn("size-4", chevronClass)} />
                    ) : (
                        <ChevronRight className={cn("size-4", chevronClass)} />
                    ),
                DayButton: CalendarDayButton,
                ...components,
            }}
            {...props}
        />
    );
}

const NAV_BUTTON =
    "pointer-events-auto inline-flex size-7 items-center justify-center rounded-control text-ink-secondary transition-colors duration-100 hover:bg-tint-hover hover:text-ink aria-disabled:pointer-events-none aria-disabled:text-ink-disabled";

/* The day itself. The states are resolved here, in order, rather than as classes on
   the cell, because several hold at once (today, outside the month, chosen) and the
   last one named has to win whatever order the stylesheet was built in. */
function CalendarDayButton({ className, day: _day, modifiers, ...props }: ComponentProps<typeof DayButton>) {
    const ref = useRef<HTMLButtonElement>(null);

    // The library moves focus by flag, not by calling focus, so arrow keys need this.
    useEffect(() => {
        if (modifiers.focused) ref.current?.focus();
    }, [modifiers.focused]);

    const inRange = modifiers.range_middle === true;
    const chosen = modifiers.selected === true && !inRange;

    return (
        <button
            ref={ref}
            type="button"
            className={cn(
                "inline-flex size-8 items-center justify-center rounded-control text-sm text-ink tabular-nums cursor-pointer",
                "transition-colors duration-75 hover:bg-tint-hover",
                modifiers.outside && "text-ink-tertiary",
                modifiers.today && "font-semibold shadow-[inset_0_0_0_1px_var(--hairline-strong)]",
                inRange && "rounded-none hover:bg-accent-tint",
                chosen && "bg-accent font-medium text-accent-ink shadow-none hover:bg-accent-hover",
                modifiers.disabled && "pointer-events-none text-ink-disabled shadow-none",
                className,
            )}
            {...props}
        />
    );
}

/* For `onOpenAutoFocus` on a popover that holds a calendar: puts focus on the day
   the arrow keys start from (the chosen one, or today) rather than on the first
   thing in the panel, which is the previous-month arrow.

   It has to happen here and not through the calendar's own `autoFocus`. Inside a
   dialog that fires before the popover has taken over the dialog's focus trap, and
   the dialog pulls focus straight back. */
export function focusCalendarDay(event: Event): void {
    event.preventDefault();
    (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('td button[tabindex="0"]')?.focus();
}
