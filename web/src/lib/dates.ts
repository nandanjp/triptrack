/* Dates and times as the strings a form holds: `YYYY-MM-DD`, `HH:MM`, and the two
   joined by a `T`. They are calendar values, not instants, so nothing here goes
   through UTC: `new Date("2027-01-12")` is midnight in Greenwich, which is the day
   before for anyone west of it. */

const pad = (n: number): string => String(n).padStart(2, "0");

export function toISODate(date: Date): string {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The local day a `YYYY-MM-DD` names, or undefined if it names none (30 February). */
export function fromISODate(value: string | null | undefined): Date | undefined {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
    if (match === null) return undefined;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return toISODate(date) === value ? date : undefined;
}

export function isTime(value: string | null | undefined): value is string {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(value ?? "");
}

/** Splits `YYYY-MM-DDTHH:MM`; either half is null when it is missing or wrong. */
export function splitDateTime(value: string | null | undefined): { date: string | null; time: string | null } {
    const [date = "", time = ""] = (value ?? "").split("T");
    return {
        date: fromISODate(date) === undefined ? null : date,
        time: isTime(time.slice(0, 5)) ? time.slice(0, 5) : null,
    };
}

const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const SHORT_DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** "Sun 27 Dec 2026" */
export const formatDay = (date: Date): string => DAY.format(date).replace(",", "");
/** "27 Dec 2026" */
export const formatShortDay = (date: Date): string => SHORT_DAY.format(date);
