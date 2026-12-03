import { CalendarClock } from "lucide-react";
import { useState } from "react";
import { Button } from "@/ui/button.tsx";
import { Calendar, focusCalendarDay } from "@/ui/calendar.tsx";
import { FieldButton, type FieldButtonProps } from "@/ui/field-button.tsx";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/ui/popover.tsx";
import { TimeColumns } from "@/ui/time-picker.tsx";
import { formatDay, fromISODate, isTime, splitDateTime, toISODate } from "@/lib/dates.ts";

export interface DateTimePickerProps extends Omit<FieldButtonProps, "value" | "onChange" | "children" | "onClear" | "icon"> {
    /** `YYYY-MM-DDTHH:MM`, local, or null for none. What a `datetime-local` input holds. */
    value: string | null;
    onChange: (value: string | null) => void;
    /** Earliest and latest day that can be chosen, `YYYY-MM-DD`. */
    min?: string | null;
    max?: string | null;
    /** The month shown when nothing is chosen yet, as any day in it. */
    openTo?: string | null;
    /** The time a day gets when it is chosen before any time is. */
    defaultTime?: string;
    minuteStep?: number;
    clearable?: boolean;
    /** Sends the value with a form, as a hidden field of this name. */
    name?: string;
}

/* A day and a time of day, in one field: the calendar with the clock beside it
   (below it, on a phone). There is no value until there is a day. A time chosen
   first is held and joins the day when one is picked. */
export function DateTimePicker({
    value,
    onChange,
    min,
    max,
    openTo,
    defaultTime = "12:00",
    minuteStep = 5,
    clearable = true,
    placeholder = "Pick a date and time",
    name,
    ...props
}: DateTimePickerProps) {
    const [open, setOpen] = useState(false);
    /** A time chosen while there is still no day to attach it to. */
    const [heldTime, setHeldTime] = useState<string | null>(null);

    const { date, time } = splitDateTime(value);
    const selected = fromISODate(date);
    // Shown even before there is a day: it is the time the day will get.
    const shownTime = date === null ? (heldTime ?? defaultTime) : (time ?? defaultTime);
    const from = fromISODate(min);
    const to = fromISODate(max);

    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (!next) setHeldTime(null);
            }}
        >
            <PopoverTrigger asChild>
                <FieldButton
                    icon={CalendarClock}
                    placeholder={placeholder}
                    onClear={clearable ? () => onChange(null) : undefined}
                    clearLabel="Clear the date and time"
                    {...props}
                >
                    {selected === undefined ? null : (
                        <>
                            {formatDay(selected)}
                            <span className="ml-2 text-ink-secondary tabular-nums">{time ?? defaultTime}</span>
                        </>
                    )}
                </FieldButton>
            </PopoverTrigger>
            {name !== undefined && <input type="hidden" name={name} value={date === null ? "" : `${date}T${time ?? defaultTime}`} />}
            <PopoverContent
                className="w-auto"
onOpenAutoFocus={focusCalendarDay}
            >
                <div className="flex max-sm:flex-col sm:divide-x sm:divide-hairline">
                    <Calendar
                        mode="single"
                        required
                        selected={selected}
                        onSelect={(day: Date) => onChange(`${toISODate(day)}T${shownTime}`)}
                        defaultMonth={selected ?? fromISODate(openTo) ?? from}
                        disabled={[...(from === undefined ? [] : [{ before: from }]), ...(to === undefined ? [] : [{ after: to }])]}
                        startMonth={from}
                        endMonth={to}
                        className="max-sm:mx-auto"
                    />
                    <TimeColumns
                        value={isTime(shownTime) ? shownTime : null}
                        onChange={(next) => (date === null ? setHeldTime(next) : onChange(`${date}T${next}`))}
                        minuteStep={minuteStep}
                        fallbackHour={defaultTime.slice(0, 2)}
                        // Beside the calendar the lists are as tall as it is; under it, on a phone, short.
                        className="sm:[&>div]:h-[17.75rem] max-sm:justify-center max-sm:border-hairline max-sm:border-t max-sm:[&>div]:h-32"
                    />
                </div>
                <div className="flex items-center justify-between gap-3 border-hairline border-t p-1.5 pl-3">
                    <p className="text-caption text-ink-tertiary">{date === null ? "Pick a day to set it." : " "}</p>
                    <PopoverClose asChild>
                        <Button variant="ghost" size="sm">
                            Done
                        </Button>
                    </PopoverClose>
                </div>
            </PopoverContent>
        </Popover>
    );
}
