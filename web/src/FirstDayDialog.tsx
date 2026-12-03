import { useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { api, type EntryKind, type ItineraryLocation } from "./api.ts";
import { Field } from "@/components/field.tsx";
import { KindPicker } from "@/components/kind-picker.tsx";
import { finePointer } from "@/lib/pointer.ts";
import { Button } from "@/ui/button.tsx";
import { DatePicker } from "@/ui/date-picker.tsx";
import { Input } from "@/ui/input.tsx";
import { TimePicker } from "@/ui/time-picker.tsx";
import { StepDialog } from "@/ui/step-dialog.tsx";

const STEPS = ["Where", "When", "First plan"] as const;
const TITLES = ["Where does it start?", "When is day one?", "What is the first thing you do?"];
const NOTES = [
  "A rough area, not an address: a city, a neighbourhood, an island.",
  "Leave it empty if you do not know yet. Days keep their order either way.",
  "One thing is enough to get going. Everything here can be changed afterwards.",
];

/* The walkthrough for an empty trip: three questions, and at the end of them the
   trip has an area, a first day in it, and one thing planned on that day. Every
   answer is optional, so the least it does is add day one. */
export function FirstDayDialog({
  tripId,
  startDate,
  locations,
  open,
  onOpenChange,
  onDone,
}: {
  tripId: string;
  startDate: string | null;
  locations: ItineraryLocation[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}) {
  const [step, setStep] = useState(0);
  const [area, setArea] = useState("");
  const [date, setDate] = useState(startDate ?? "");
  const [kind, setKind] = useState<EntryKind>("activity");
  const [time, setTime] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    setError(null);
    setBusy(true);
    try {
      const where = area.trim();
      const locationIds: string[] = [];
      if (where !== "") {
        const known = locations.find((l) => l.name.toLowerCase() === where.toLowerCase());
        locationIds.push(known?.id ?? (await api.addLocation(tripId, where)).id);
      }
      const day = await api.addDay(tripId, { date: date === "" ? null : date, locationIds });
      if (title.trim() !== "") {
        await api.addEntry(tripId, day.id, { kind, title, startsAt: time === "" ? null : time });
      }
      onDone();
      onOpenChange(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const last = step === STEPS.length - 1;

  return (
    <StepDialog
      open={open}
      onOpenChange={onOpenChange}
      steps={STEPS}
      step={step}
      title={TITLES[step]}
      description={NOTES[step]}
      className="h-[min(27rem,90dvh)] max-w-xl"
      footer={
        <>
          {step > 0 && (
            <Button variant="ghost" onClick={() => setStep(step - 1)}>
              <ArrowLeft />
              Back
            </Button>
          )}
          <span className="flex-1" />
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Not now
          </Button>
          <Button variant="primary" type="submit" form="first-day" disabled={busy}>
            {last ? <Sparkles /> : null}
            {last ? (busy ? "Working" : "Add day one") : "Next"}
            {!last && <ArrowRight />}
          </Button>
        </>
      }
    >
      <form
        id="first-day"
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (last) void finish();
          else setStep(step + 1);
        }}
      >
        {step === 0 && (
          <>
            <Field label="Area">
              <Input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Seoul" autoFocus={finePointer()} className="h-11 text-lg" />
            </Field>
            {locations.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {locations.map((l) => (
                  <Button key={l.id} type="button" size="sm" variant={l.name === area ? "subtle" : "secondary"} onClick={() => setArea(l.name)}>
                    {l.name}
                  </Button>
                ))}
              </div>
            )}
          </>
        )}

        {step === 1 && (
          <Field label="Date" hint={startDate !== null && date === startDate ? "The day the trip starts." : undefined}>
            <DatePicker value={date === "" ? null : date} onChange={(next) => setDate(next ?? "")} openTo={startDate} placeholder="No date yet" />
          </Field>
        )}

        {step === 2 && (
          <>
            <KindPicker size="lg" value={kind} onChange={setKind} />
            <div className="grid grid-cols-[8.5rem_1fr] gap-3">
              <Field label="Time">
                <TimePicker value={time === "" ? null : time} onChange={(next) => setTime(next ?? "")} placeholder="Any time" />
              </Field>
              <Field label="What">
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Land, drop the bags" autoFocus={finePointer()} />
              </Field>
            </div>
          </>
        )}

        {error !== null && <p className="text-sm text-danger">{error}</p>}
      </form>
    </StepDialog>
  );
}
