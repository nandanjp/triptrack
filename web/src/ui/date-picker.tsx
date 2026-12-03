import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { Calendar, focusCalendarDay } from "@/ui/calendar.tsx";
import { FieldButton, type FieldButtonProps } from "@/ui/field-button.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover.tsx";
import { formatDay, formatShortDay, fromISODate, toISODate } from "@/lib/dates.ts";

type Shared = Omit<FieldButtonProps, "value" | "onChange" | "children" | "onClear" | "icon"> & {
    /** Earliest and latest day that can be chosen, `YYYY-MM-DD`. */
    min?: string | null;
    max?: string | null;
    /** Show the cross that empties it. On by default; turn off for a required date. */
    clearable?: boolean;
};

/** What react-day-picker needs to grey out days outside `min` and `max`. */
function bounds(min?: string | null, max?: string | null) {
    const from = fromISODate(min);
    const to = fromISODate(max);
    return {
        disabled: [...(from === undefined ? [] : [{ before: from }]), ...(to === undefined ? [] : [{ after: to }])],
        startMonth: from,
        endMonth: to,
    };
}

export interface DatePickerProps extends Shared {
    /** `YYYY-MM-DD`, or null for none. */
    value: string | null;
    onChange: (value: string | null) => void;
    /** The month shown when nothing is chosen yet, as any day in it. Today's, if not given. */
    openTo?: string | null;
    /** Sends the value with a form, as a hidden field of this name. */
    name?: string;
}

/* One day. The value is a string, `YYYY-MM-DD`: a calendar day, not an instant, so
   it means the same day in every time zone. Choosing a day closes the calendar. */
export function DatePicker({
    value,
    onChange,
    min,
    max,
    openTo,
    clearable = true,
    placeholder = "Pick a date",
    name,
    ...props
}: DatePickerProps) {
    const [open, setOpen] = useState(false);
    const selected = fromISODate(value);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <FieldButton
                    icon={CalendarDays}
                    placeholder={placeholder}
                    onClear={clearable ? () => onChange(null) : undefined}
                    clearLabel="Clear the date"
                    {...props}
                >
                    {selected === undefined ? null : formatDay(selected)}
                </FieldButton>
            </PopoverTrigger>
            {name !== undefined && <input type="hidden" name={name} value={selected === undefined ? "" : (value ?? "")} />}
            <PopoverContent
                className="w-auto"
onOpenAutoFocus={focusCalendarDay}
            >
                <Calendar
                    mode="single"
                    // Required, so pressing the chosen day again keeps it. The cross is how it is emptied.
                    required
                    selected={selected}
                    onSelect={(day: Date) => {
                        onChange(toISODate(day));
                        setOpen(false);
                    }}
                    defaultMonth={selected ?? fromISODate(openTo) ?? fromISODate(min)}
                    {...bounds(min, max)}
                />
            </PopoverContent>
        </Popover>
    );
}

export type DateRange = { from: string | null; to: string | null };

export interface DateRangePickerProps extends Shared {
    /** Both `YYYY-MM-DD`. A range may be half chosen: a start with no end. */
    value: DateRange;
    onChange: (value: DateRange) => void;
    /** Sends the two ends with a form, as hidden fields of these names. */
    names?: { from: string; to: string };
}

/* A first and a last day, in one field. The first press sets the start and the
   second the end, whichever order they come in; pressing again starts over. The
   calendar closes once both are set. */
export function DateRangePicker({
    value,
    onChange,
    min,
    max,
    clearable = true,
    placeholder = "Pick dates",
    names,
    ...props
}: DateRangePickerProps) {
    const [open, setOpen] = useState(false);
    const from = fromISODate(value.from);
    const to = from === undefined ? undefined : fromISODate(value.to);

    const press = (day: Date) => {
        const pressed = toISODate(day);
        // Nothing yet, or a finished range: this is a new start.
        if (from === undefined || to !== undefined) return onChange({ from: pressed, to: null });
        onChange(day < from ? { from: pressed, to: toISODate(from) } : { from: toISODate(from), to: pressed });
        setOpen(false);
    };

    const label =
        from === undefined
            ? null
            : to === undefined
              ? `${formatShortDay(from)} –`
              : `${formatShortDay(from)} – ${formatShortDay(to)}`;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <FieldButton
                    icon={CalendarDays}
                    placeholder={placeholder}
                    onClear={clearable ? () => onChange({ from: null, to: null }) : undefined}
                    clearLabel="Clear the dates"
                    {...props}
                >
                    {label}
                </FieldButton>
            </PopoverTrigger>
            {names !== undefined && (
                <>
                    <input type="hidden" name={names.from} value={from === undefined ? "" : toISODate(from)} />
                    <input type="hidden" name={names.to} value={to === undefined ? "" : toISODate(to)} />
                </>
            )}
            <PopoverContent
                className="w-auto"
onOpenAutoFocus={focusCalendarDay}
            >
                <Calendar
                    mode="range"
                    selected={{ from, to }}
                    // The library's own idea of what a press does to a range is ignored;
                    // only the day pressed is taken from it.
                    onSelect={(_range, pressed) => press(pressed)}
                    defaultMonth={from ?? fromISODate(min)}
                    {...bounds(min, max)}
                />
                <p className="border-hairline border-t px-3 py-2 text-caption text-ink-tertiary">
                    {from !== undefined && to === undefined ? "Now the last day." : "Pick the first day, then the last."}
                </p>
            </PopoverContent>
        </Popover>
    );
}
