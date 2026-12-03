import { useState } from "react";
import { ArrowLeft, ArrowRight, Plus, X } from "lucide-react";
import { api, type TripSummary } from "./api.ts";
import { Avatar } from "@/components/avatar.tsx";
import { Field } from "@/components/field.tsx";
import { OptionSelect } from "@/components/option-select.tsx";
import { CURRENCIES } from "@/lib/currencies.ts";
import { finePointer } from "@/lib/pointer.ts";
import { Button } from "@/ui/button.tsx";
import { DateRangePicker } from "@/ui/date-picker.tsx";
import { Input } from "@/ui/input.tsx";
import { StepDialog } from "@/ui/step-dialog.tsx";

const CURRENCY_OPTIONS = CURRENCIES.map((code) => ({ value: code, label: code }));

const STEPS = ["Name", "Dates", "People"] as const;
const TITLES = ["Where are you going?", "When is it?", "Who's coming?"];
const NOTES = [
  "A name is all a trip needs to exist.",
  "Optional. A trip you are only dreaming about still gets an itinerary.",
  "Add them by name. Nobody needs an account, and you can do this later.",
];

export function NewTripDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (trip: TripSummary) => void;
}) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [homeCurrency, setHomeCurrency] = useState("CAD");
  const [people, setPeople] = useState<string[]>([]);
  const [person, setPerson] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const addPerson = () => {
    const next = person.trim();
    // A name is taken once per trip whatever its case, and "Me" is the seat the creator gets.
    const taken = ["me", ...people.map((p) => p.toLowerCase())];
    if (next !== "" && !taken.includes(next.toLowerCase())) setPeople([...people, next]);
    setPerson("");
  };

  const create = async () => {
    setError(null);
    setBusy(true);
    try {
      const trip = await api.createTrip({
        name,
        startDate: startDate === "" ? null : startDate,
        endDate: endDate === "" ? null : endDate,
        homeCurrency,
      });
      for (const displayName of people) await api.addParticipant(trip.id, displayName);
      setStep(0);
      setName("");
      setStartDate("");
      setEndDate("");
      setPeople([]);
      onCreated(trip);
      onOpenChange(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  // One form for every step, so Enter always means "go on".
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (step < STEPS.length - 1) setStep(step + 1);
    // A name still in the field is added, not thrown away by creating the trip.
    else if (person.trim() !== "") addPerson();
    else void create();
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
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="new-trip" disabled={busy || name.trim() === ""}>
            {last ? (busy ? "Working" : "Create trip") : "Next"}
            {!last && <ArrowRight />}
          </Button>
        </>
      }
    >
      <form id="new-trip" onSubmit={submit} className="grid gap-4">
        {step === 0 && (
          <>
            <Field label="Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus={finePointer()} placeholder="Korea" className="h-11 text-lg" />
            </Field>
            <Field label="Home currency" hint="What you think in. Spending abroad is still recorded in its own currency.">
              <OptionSelect value={homeCurrency} onValueChange={setHomeCurrency} options={CURRENCY_OPTIONS} />
            </Field>
          </>
        )}

        {step === 1 && (
          <Field label="Dates" hint="The first day, then the last. One day on its own is fine.">
            <DateRangePicker
              value={{ from: startDate === "" ? null : startDate, to: endDate === "" ? null : endDate }}
              onChange={(range) => {
                setStartDate(range.from ?? "");
                setEndDate(range.to ?? "");
              }}
            />
          </Field>
        )}

        {step === 2 && (
          <>
            <div className="flex items-center gap-2">
              <Input value={person} onChange={(e) => setPerson(e.target.value)} placeholder="A name" autoFocus={finePointer()} aria-label="Someone coming" />
              <Button type="button" onClick={addPerson} disabled={person.trim() === ""}>
                <Plus />
                Add
              </Button>
            </div>
            <ul className="flex flex-wrap gap-2">
              <li className="flex h-9 items-center gap-2 rounded-full bg-tint-hover pr-3 pl-1 text-sm font-medium">
                <Avatar name="You" color="blue" />
                You
              </li>
              {people.map((p) => (
                <li key={p} className="flex h-9 animate-pop items-center gap-2 rounded-full bg-tint-hover pr-1 pl-1 text-sm font-medium">
                  <Avatar name={p} />
                  {p}
                  <Button type="button" variant="ghost" size="icon-sm" className="rounded-full" aria-label={`Remove ${p}`} onClick={() => setPeople(people.filter((x) => x !== p))}>
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}

        {error !== null && <p className="text-sm text-danger">{error}</p>}
      </form>
    </StepDialog>
  );
}
