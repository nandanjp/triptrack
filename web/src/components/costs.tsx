import { useEffect, useState } from "react";
import { EyeOff, Plus } from "lucide-react";
import { formatMinor } from "../../../src/expenses/money.ts";
import { api, type Expense, type Participant } from "../api.ts";
import { Link, tripPath } from "../routing.ts";
import { ExpenseDialog } from "@/components/expense-dialog.tsx";
import { Avatar, Badge, Button, TextLink, useToast } from "@kujoforall/paper-ui";

/**
 * What a day or a booking cost: the expenses held against it, their total in
 * each currency, and the way to add another. The money itself lives under
 * Money; this is the same records seen from where they were spent.
 */
export function Costs({
  tripId,
  participants,
  myParticipantId,
  against,
  version,
  onChange,
}: {
  tripId: string;
  participants: Participant[];
  myParticipantId: string;
  against: { label: string; dayId?: string; bookingId?: string };
  version: number;
  onChange: () => void;
}) {
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [open, setOpen] = useState(false);

  const toast = useToast();
  const load = () => {
    api
      .expenses(tripId)
      .then(setExpenses)
      .catch(() => toast({ tone: "error", message: "The costs could not be loaded.", action: { label: "Try again", onAction: load } }));
  };
  useEffect(load, [tripId, version]);

  const mine = (expenses ?? []).filter((e) => (against.dayId !== undefined && e.dayId === against.dayId) || (against.bookingId !== undefined && e.bookingId === against.bookingId));
  const totals = new Map<string, number>();
  for (const e of mine) totals.set(e.currency, (totals.get(e.currency) ?? 0) + e.amountMinor);

  return (
    <div>
      {mine.length > 0 && (
        <ul className="grid gap-0.5">
          {mine.map((expense) => (
            <li key={expense.id} className="flex animate-rise-in items-center gap-2.5 rounded-control px-1.5 py-1.5 text-sm transition-colors hover:bg-tint-hover">
              <Avatar name={expense.paidByName} size="xs" />
              <span className="min-w-0 flex-1 truncate">
                {expense.description}
                <span className="ml-2 text-ink-tertiary">{expense.paidByName} paid</span>
                {expense.isPrivate && (
                  <Badge color="gray" className="ml-2">
                    <EyeOff className="size-3" />
                    private
                  </Badge>
                )}
              </span>
              <span className="tabular-nums shrink-0 font-medium">{formatMinor(expense.amountMinor, expense.currency)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Button variant="ghost" size="sm" className="text-ink-secondary" onClick={() => setOpen(true)}>
          <Plus />
          Add a cost
        </Button>
        {totals.size > 0 && (
          <span className="tabular-nums text-sm text-ink-secondary">
            {[...totals].map(([currency, minor]) => formatMinor(minor, currency)).join(" · ")} in all
          </span>
        )}
        <TextLink asChild variant="action" className="ml-auto text-sm">
          <Link href={tripPath(tripId, "money")}>All spending</Link>
        </TextLink>
      </div>
      <ExpenseDialog
        tripId={tripId}
        participants={participants}
        myParticipantId={myParticipantId}
        open={open}
        onOpenChange={setOpen}
        against={against}
        onAdded={() => {
          load();
          onChange();
        }}
      />
    </div>
  );
}
