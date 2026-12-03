import { Clock } from "lucide-react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { FieldButton, type FieldButtonProps } from "@/ui/field-button.tsx";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/ui/popover.tsx";
import { Button } from "@/ui/button.tsx";
import { isTime } from "@/lib/dates.ts";
import { cn } from "@/lib/utils.ts";

const pad = (n: number): string => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, hour) => pad(hour));

/** Every `step` minutes, plus the one already chosen if it falls between them. */
function minutesFor(step: number, chosen: string | null): string[] {
    const safe = Number.isInteger(step) && step > 0 && step <= 30 ? step : 5;
    const minutes = new Set<string>();
    for (let minute = 0; minute < 60; minute += safe) minutes.add(pad(minute));
    if (chosen !== null) minutes.add(chosen);
    return [...minutes].sort();
}

/* One scrolling column of a clock. A listbox with one tab stop: arrows move, and
   moving does not choose, so a time can be read off before it is changed. */
function Column({
    label,
    options,
    value,
    onChange,
}: {
    label: string;
    options: string[];
    value: string | null;
    onChange: (value: string) => void;
}) {
    const list = useRef<HTMLDivElement>(null);

    // Open on the chosen value, centred. Set on the column itself: scrollIntoView
    // would scroll every ancestor too, and the page would jump under the popover.
    useLayoutEffect(() => {
        const el = list.current;
        const chosen = el?.querySelector<HTMLElement>("[aria-selected=true]");
        if (el == null || chosen == null) return;
        el.scrollTop = chosen.offsetTop - el.clientHeight / 2 + chosen.offsetHeight / 2;
    }, []);

    const move = (event: KeyboardEvent<HTMLDivElement>) => {
        const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
        if (!keys.includes(event.key)) return;
        event.preventDefault();
        const items = [...(list.current?.querySelectorAll<HTMLElement>("[role=option]") ?? [])];
        const at = items.indexOf(document.activeElement as HTMLElement);
        const next =
            event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : event.key === "ArrowDown" ? at + 1 : at - 1;
        items[Math.max(0, Math.min(items.length - 1, next))]?.focus();
    };

    const tabStop = value !== null && options.includes(value) ? value : options[0];

    return (
        <div
            ref={list}
            role="listbox"
            aria-label={label}
            onKeyDown={move}
            className="relative flex h-56 w-14 flex-col gap-0.5 overflow-y-auto overscroll-contain p-1.5 [scrollbar-width:thin]"
        >
            {options.map((option) => (
                <button
                    key={option}
                    type="button"
                    role="option"
                    aria-selected={option === value}
                    tabIndex={option === tabStop ? 0 : -1}
                    onClick={() => onChange(option)}
                    className={cn(
                        "flex h-7 shrink-0 items-center justify-center rounded-control text-sm tabular-nums cursor-pointer",
                        "transition-colors duration-75",
                        option === value
                            ? "bg-accent font-medium text-accent-ink hover:bg-accent-hover"
                            : "text-ink hover:bg-tint-hover",
                    )}
                >
                    {option}
                </button>
            ))}
        </div>
    );
}

/* Hours beside minutes. Choosing one before the other fills the other in: an hour
   alone is on the hour, a minute alone is in the hour given as `fallbackHour`. */
export function TimeColumns({
    value,
    onChange,
    minuteStep = 5,
    fallbackHour = "12",
    className,
}: {
    /** `HH:MM`, 24-hour, or null for none. */
    value: string | null;
    onChange: (value: string) => void;
    minuteStep?: number;
    fallbackHour?: string;
    className?: string;
}) {
    const [hour, minute] = isTime(value) ? (value.split(":") as [string, string]) : [null, null];

    return (
        <div className={cn("flex divide-x divide-hairline", className)}>
            <Column label="Hour" options={HOURS} value={hour} onChange={(next) => onChange(`${next}:${minute ?? "00"}`)} />
            <Column
                label="Minute"
                options={minutesFor(minuteStep, minute)}
                value={minute}
                onChange={(next) => onChange(`${hour ?? fallbackHour}:${next}`)}
            />
        </div>
    );
}

export interface TimePickerProps extends Omit<FieldButtonProps, "value" | "onChange" | "children" | "onClear" | "icon"> {
    /** `HH:MM`, 24-hour, or null for none. */
    value: string | null;
    onChange: (value: string | null) => void;
    minuteStep?: number;
    /** Show the cross that empties it. On by default; turn off for a required time. */
    clearable?: boolean;
    /** Sends the value with a form, as a hidden field of this name. */
    name?: string;
}

/* A time of day. The value is a string, `HH:MM`, which is what a form holds and
   what a `time` column takes; anything else passed in shows as empty. */
export function TimePicker({
    value,
    onChange,
    minuteStep = 5,
    clearable = true,
    placeholder = "Pick a time",
    name,
    ...props
}: TimePickerProps) {
    const [open, setOpen] = useState(false);
    const time = isTime(value) ? value : null;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <FieldButton
                    icon={Clock}
                    placeholder={placeholder}
                    onClear={clearable ? () => onChange(null) : undefined}
                    clearLabel="Clear the time"
                    {...props}
                >
                    {time === null ? null : <span className="tabular-nums">{time}</span>}
                </FieldButton>
            </PopoverTrigger>
            {name !== undefined && <input type="hidden" name={name} value={time ?? ""} />}
            <PopoverContent className="w-auto">
                <TimeColumns value={time} onChange={onChange} minuteStep={minuteStep} />
                <div className="flex justify-end border-hairline border-t p-1.5">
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
