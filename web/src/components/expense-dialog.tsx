import { useState } from "react";
import { parseAmount } from "../../../src/expenses/money.ts";
import { api, type Participant } from "../api.ts";
import { CURRENCIES } from "@/lib/currencies.ts";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Input } from "@/ui/input.tsx";
import { Field } from "@/components/field.tsx";
import { LabeledCheckbox } from "@/components/labeled-checkbox.tsx";
import { OptionSelect } from "@/components/option-select.tsx";

type Draft = {
  description: string;
  amount: string;
  currency: string;
  paidByParticipantId: string;
  consumerIds: string[];
  isPrivate: boolean;
};

/**
 * Recording what something cost. Opened from Money it is a loose expense;
 * opened from a day or a booking it is held against that, so the page it was
 * added from can show what it cost.
 */
export function ExpenseDialog({
  tripId,
  participants,
  myParticipantId,
  open,
  onOpenChange,
  against,
  onAdded,
}: {
  tripId: string;
  participants: Participant[];
  myParticipantId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What the expense is for, named in the dialog and stored with it. */
  against?: { label: string; dayId?: string; bookingId?: string };
  onAdded: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({
    description: "",
    amount: "",
    currency: CURRENCIES[0] ?? "CAD",
    paidByParticipantId: myParticipantId,
    consumerIds: participants.map((p) => p.id),
    isPrivate: false,
  });

  const nameFor = (id: string) => participants.find((p) => p.id === id)?.displayName ?? "someone";
  const payerOutside = !draft.isPrivate && !draft.consumerIds.includes(draft.paidByParticipantId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add expense</DialogTitle>
          {against !== undefined && <DialogDescription>For {against.label}.</DialogDescription>}
        </DialogHeader>
        <DialogBody className="grid gap-4">
          <form
            id="new-expense"
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = parseAmount(draft.amount, draft.currency);
              if (!parsed.ok) {
                setError(parsed.error);
                return;
              }
              setBusy(true);
              setError(null);
              api
                .addExpense(tripId, {
                  description: draft.description,
                  amountMinor: parsed.amountMinor,
                  currency: draft.currency,
                  paidByParticipantId: draft.paidByParticipantId,
                  isPrivate: draft.isPrivate,
                  dayId: against?.dayId ?? null,
                  bookingId: against?.bookingId ?? null,
                  ...(draft.isPrivate ? {} : { consumerIds: draft.consumerIds }),
                })
                .then(() => {
                  // Currency and payer repeat from one receipt to the next. Who it was
                  // for does not, and a kept "private" hides the split it changes.
                  setDraft({ ...draft, description: "", amount: "", isPrivate: false, consumerIds: participants.map((p) => p.id) });
                  onOpenChange(false);
                  onAdded();
                })
                .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
                .finally(() => setBusy(false));
            }}
          >
            <Field label="What it was for">
              <Input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="Dinner at Gwangjang" required autoFocus />
            </Field>

            <div className="grid grid-cols-[1fr_6rem] gap-3">
              <Field label="Amount">
                <Input value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} placeholder="0.00" inputMode="decimal" className="numeric text-right" required />
              </Field>
              <Field label="Currency">
                <OptionSelect value={draft.currency} onValueChange={(currency) => setDraft({ ...draft, currency })} options={CURRENCIES.map((code) => ({ value: code, label: code }))} />
              </Field>
            </div>

            <Field label="Paid by">
              <OptionSelect
                value={draft.paidByParticipantId}
                onValueChange={(paidByParticipantId) => setDraft({ ...draft, paidByParticipantId })}
                options={participants.map((p) => ({ value: p.id, label: p.displayName }))}
              />
            </Field>

            {!draft.isPrivate && (
              <Field label="Split between" hint={payerOutside ? `${nameFor(draft.paidByParticipantId)} is owed the whole amount.` : "Anything that will not divide evenly goes to whoever paid."}>
                <div className="flex flex-wrap gap-x-1 gap-y-0.5">
                  {participants.map((p) => {
                    const on = draft.consumerIds.includes(p.id);
                    return (
                      <LabeledCheckbox
                        key={p.id}
                        checked={on}
                        onCheckedChange={() => setDraft({ ...draft, consumerIds: on ? draft.consumerIds.filter((id) => id !== p.id) : [...draft.consumerIds, p.id] })}
                      >
                        {p.displayName}
                      </LabeledCheckbox>
                    );
                  })}
                </div>
              </Field>
            )}

            <LabeledCheckbox checked={draft.isPrivate} onCheckedChange={(value) => setDraft({ ...draft, isPrivate: value })} className="-ml-1.5">
              <span className="text-ink-secondary">Private — only you see it, and it stays out of the split</span>
            </LabeledCheckbox>

            {error !== null && <p className="text-sm text-danger">{error}</p>}
          </form>
        </DialogBody>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="new-expense"
            disabled={busy || draft.description.trim() === "" || draft.amount.trim() === "" || (!draft.isPrivate && draft.consumerIds.length === 0)}
          >
            {busy ? "Working" : "Add expense"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
