import { useEffect, useState } from "react";
import { EyeOff, Plus, Receipt, Trash2, UserRound, Wallet, type LucideIcon } from "lucide-react";
import { formatMinor } from "../../src/expenses/money.ts";
import { api, type CurrencyTotal, type Expense, type ExpenseSummary, type Participant } from "./api.ts";
import { useConfirmed } from "@/components/confirm-dialog.tsx";
import { IconTile } from "@/components/icon-tile.tsx";
import { Avatar, Badge, Button, Callout, EmptyState, type TagColor, useToast } from "@kujoforall/paper-ui";
import { ExpenseDialog } from "@/components/expense-dialog.tsx";
import { Panel, PanelHeader } from "@/components/section.tsx";
import { ListPlaceholder, LoadFailed } from "@/components/placeholders.tsx";

/** One figure per currency. Converting would let a rate change the past. */
function Total({ label, totals, note, icon, color }: { label: string; totals: CurrencyTotal[]; note: string; icon: LucideIcon; color: TagColor }) {
  return (
    <div className="flex min-w-0 flex-1 gap-3 px-4 py-3">
      <IconTile icon={icon} color={color} />
      <div className="min-w-0 flex-1">
      <p className="text-sm text-ink-secondary">{label}</p>
      <p className="tabular-nums mt-0.5 flex flex-wrap items-baseline gap-x-3 text-h3 text-ink">
        {totals.length === 0 ? <span className="text-ink-tertiary">Nothing yet</span> : null}
        {totals.map((t) => (
          <span key={t.currency}>{formatMinor(t.totalMinor, t.currency)}</span>
        ))}
      </p>
      <p className="mt-0.5 text-sm text-ink-tertiary">{note}</p>
      </div>
    </div>
  );
}

export function Expenses({
  tripId,
  participants,
  myParticipantId,
  version,
  onChange,
}: {
  tripId: string;
  participants: Participant[];
  myParticipantId: string;
  version: number;
  onChange: () => void;
}) {
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const ask = useConfirmed();

  const load = () => {
    Promise.all([api.expenses(tripId), api.expenseSummary(tripId)])
      .then(([e, s]) => {
        setExpenses(e);
        setSummary(s);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
  };

  useEffect(load, [tripId, version]);

  const toast = useToast();
  // An action that fails says so beside you, in the kit's toast, not at the foot of the page.
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      load();
      onChange();
    } catch (err: unknown) {
      toast({ tone: "error", message: err instanceof Error ? err.message : String(err) });
    }
  };

  if (expenses === null || summary === null) return error === null ? <ListPlaceholder rows={4} /> : <LoadFailed what="The spending" error={error} retry={() => { setError(null); load(); }} />;

  return (
    <div className="grid animate-rise-in gap-7">
      <Panel className="flex flex-row flex-wrap divide-x divide-hairline">
        <Total
          icon={Wallet}
          color="green"
          label="The trip"
          totals={summary.shared}
          note="Everything shared, in the currency it was spent."
        />
        <Total icon={UserRound} color="blue" label="You" totals={summary.mine} note="Your share, plus your private spending." />
      </Panel>

      <Panel>
        <PanelHeader
          title="Spending"
          description="Who fronted the money and whose it was are different questions, so both get recorded."
          action={
            <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
              <Plus />
              Add expense
            </Button>
          }
        />

        {expenses.length === 0 ? (
          <EmptyState compact icon={Receipt} title="Nothing recorded yet" description="Add what you spend as you go and the split works itself out at the end." />
        ) : (
          <ul className="divide-y divide-hairline">
            {expenses.map((expense) => (
              <li
                key={expense.id}
                className="group flex animate-rise-in flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 transition-colors hover:bg-tint-hover"
              >
                <Avatar name={expense.paidByName} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="text-ink">{expense.description}</span>
                  {expense.isPrivate && (
                    <Badge color="gray" className="ml-2">
                      <EyeOff className="size-3" />
                      private
                    </Badge>
                  )}
                  <span className="mt-0.5 block text-sm text-ink-secondary">
                    {expense.paidByName} paid
                    {expense.shares.length > 0 &&
                      ` — ${expense.shares
                        .map((s) => `${s.displayName} ${formatMinor(s.amountMinor, expense.currency)}`)
                        .join(", ")}`}
                  </span>
                </span>

                <span className="tabular-nums shrink-0 font-medium text-ink">
                  {formatMinor(expense.amountMinor, expense.currency)}
                </span>

                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${expense.description}`}
                  className="shrink-0 opacity-0 max-md:opacity-100 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
                  onClick={() =>
                    void ask({
                      title: `Delete ${expense.description}?`,
                      description: `${formatMinor(expense.amountMinor, expense.currency)} comes out of the totals and out of what everyone owes.`,
                      label: "Delete expense",
                      run: () => act(() => api.removeExpense(tripId, expense.id)),
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {error !== null && (
        <Callout tone="danger" role="alert">
          {error}
        </Callout>
      )}

      <ExpenseDialog
        tripId={tripId}
        participants={participants}
        myParticipantId={myParticipantId}
        open={open}
        onOpenChange={setOpen}
        onAdded={() => {
          load();
          onChange();
        }}
      />
    </div>
  );
}
