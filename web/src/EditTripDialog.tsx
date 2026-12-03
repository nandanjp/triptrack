import { useEffect, useState } from "react";
import { api, type TripDetail } from "./api.ts";
import { Field } from "@/components/field.tsx";
import { OptionSelect } from "@/components/option-select.tsx";
import { CURRENCIES } from "@/lib/currencies.ts";
import { Button } from "@/ui/button.tsx";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui/dialog.tsx";
import { DateRangePicker } from "@/ui/date-picker.tsx";
import { Input } from "@/ui/input.tsx";

/** A trip's own name, dates and currency. The days keep the dates they have. */
export function EditTripDialog({
  trip,
  open,
  onOpenChange,
  onSaved,
}: {
  trip: TripDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(trip.name);
  const [startDate, setStartDate] = useState(trip.startDate ?? "");
  const [endDate, setEndDate] = useState(trip.endDate ?? "");
  const [homeCurrency, setHomeCurrency] = useState(trip.homeCurrency);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Opened again after a save or a shift, it starts from what the trip is now.
  useEffect(() => {
    if (!open) return;
    setName(trip.name);
    setStartDate(trip.startDate ?? "");
    setEndDate(trip.endDate ?? "");
    setHomeCurrency(trip.homeCurrency);
    setError(null);
  }, [open, trip]);

  // A trip keeps a currency the picker does not list.
  const currencies = CURRENCIES.includes(trip.homeCurrency) ? CURRENCIES : [trip.homeCurrency, ...CURRENCIES];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit trip</DialogTitle>
          <DialogDescription>
            Changing the dates here leaves each day where it is. To move the whole trip, use "Trip
            moved?" on the Days tab.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form
            id="edit-trip"
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              setBusy(true);
              api
                .updateTrip(trip.id, {
                  name,
                  startDate: startDate === "" ? null : startDate,
                  endDate: endDate === "" ? null : endDate,
                  homeCurrency,
                })
                .then(() => {
                  onSaved();
                  onOpenChange(false);
                })
                .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
                .finally(() => setBusy(false));
            }}
          >
            <Field label="Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <Field label="Dates">
              <DateRangePicker
                value={{ from: startDate === "" ? null : startDate, to: endDate === "" ? null : endDate }}
                onChange={(range) => {
                  setStartDate(range.from ?? "");
                  setEndDate(range.to ?? "");
                }}
              />
            </Field>
            <Field label="Home currency" hint="What you think in. Spending abroad is still recorded in its own currency.">
              <OptionSelect
                value={homeCurrency}
                onValueChange={setHomeCurrency}
                options={currencies.map((code) => ({ value: code, label: code }))}
              />
            </Field>
            {error !== null && <p className="text-sm text-danger">{error}</p>}
          </form>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="edit-trip" disabled={busy || name.trim() === ""}>
            {busy ? "Working" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
