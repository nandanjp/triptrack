import { useEffect, useState } from "react";
import { ArrowRight, Check, Lock, Scale, Undo2 } from "lucide-react";
import { formatMinor } from "../../src/expenses/money.ts";
import { api, type SettlementView } from "./api.ts";
import { Avatar, Button, Callout, Collapsible, CollapsibleContent, CollapsibleTrigger, EmptyState, useToast } from "@kujoforall/paper-ui";
import { Panel, PanelBody, PanelHeader } from "@/components/section.tsx";
import { ListPlaceholder, LoadFailed } from "@/components/placeholders.tsx";

export function Settlement({
  tripId,
  isOwner,
  version,
  onChange,
}: {
  tripId: string;
  isOwner: boolean;
  version: number;
  onChange: () => void;
}) {
  const [view, setView] = useState<SettlementView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    api
      .settlement(tripId)
      .then(setView)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  };

  useEffect(load, [tripId, version]);

  const toast = useToast();
  // An action that fails says so beside you, in the kit's toast, not at the foot of the page.
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      load();
      onChange();
    } catch (e: unknown) {
      toast({ tone: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };

  if (view === null) return error === null ? <ListPlaceholder /> : <LoadFailed what="The balances" error={error} retry={() => { setError(null); load(); }} />;

  const nameFor = (id: string) => view.participants.find((p) => p.id === id)?.displayName ?? "someone";
  const settled = view.settledAt !== null;

  return (
    <div className="grid animate-rise-in gap-4">
      <Panel>
        <PanelHeader
          title="Settling up"
          description={
            settled
              ? "The money is closed. Expenses are read-only until this is reopened."
              : "Balances are worked out from what everyone paid and owes, every time you look."
          }
          action={
            isOwner &&
            (settled ? (
              <Button variant="secondary" size="sm" onClick={() => act(() => api.reopenTrip(tripId))}>
                <Undo2 />
                Reopen
              </Button>
            ) : (
              <span className="flex flex-col items-end gap-1">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={view.outstanding}
                  aria-describedby={view.outstanding ? "settle-first" : undefined}
                  onClick={() => act(() => api.settleTrip(tripId))}
                >
                  <Lock />
                  Mark settled
                </Button>
                {/* A disabled button shows no tooltip, so why it is disabled is said in words. */}
                {view.outstanding && (
                  <span id="settle-first" className="text-caption text-ink-tertiary">
                    Record the remaining payments first
                  </span>
                )}
              </span>
            ))
          }
        />

        {settled && (
          <PanelBody className="flex items-center gap-2 border-b border-hairline text-sm text-tag-green-ink">
            <Check className="size-4" />
            Settled on{" "}
            {new Date(view.settledAt ?? "").toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </PanelBody>
        )}

        {view.perCurrency.length === 0 ? (
          <EmptyState
            compact
            icon={Scale}
            title="Nothing shared yet"
            description="Once there are expenses with more than one person on them, the balances and the shortest set of payments that clears them show up here."
          />
        ) : (
          <div className="divide-y divide-hairline">
            {view.perCurrency.map((group) => (
              <section key={group.currency} className="px-4 py-3">
                {view.perCurrency.length > 1 && (
                  <h3 className="tabular-nums mb-2 text-sm font-medium text-ink-secondary">{group.currency}</h3>
                )}

                {group.inconsistency !== null && (
                  // Impossible by construction, so silence would be worse than
                  // an alarming message.
                  <Callout tone="danger" role="alert" className="mb-2">
                    These balances do not add up ({group.inconsistency}). Something is wrong with
                    the recorded spending.
                  </Callout>
                )}

                {group.balances.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-tag-green-ink">
                    <Check className="size-4" />
                    Everyone is square.
                  </p>
                ) : (
                  <>
                    <ul className="grid gap-1">
                      {group.balances.map((balance) => (
                        <li key={balance.participantId} className="flex animate-rise-in items-center gap-2 text-sm">
                          <Avatar name={nameFor(balance.participantId)} size="sm" />
                          <span className="min-w-0 flex-1 truncate text-ink">
                            {nameFor(balance.participantId)}
                          </span>
                          <span
                            className={
                              balance.netMinor > 0
                                ? "tabular-nums text-tag-green-ink"
                                : "tabular-nums text-tag-orange-ink"
                            }
                          >
                            {balance.netMinor > 0
                              ? `is owed ${formatMinor(balance.netMinor, group.currency)}`
                              : `owes ${formatMinor(-balance.netMinor, group.currency)}`}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {group.plan.length > 0 && (
                      <div className="mt-3 rounded-control border border-hairline bg-surface-sunken p-2.5">
                        <p className="mb-1.5 text-sm text-ink-secondary">
                          {group.plan.length === 1
                            ? "One payment clears this:"
                            : `${group.plan.length} payments clear this:`}
                        </p>
                        <ul className="grid gap-1">
                          {group.plan.map((transfer, index) => (
                            <li
                              key={`${transfer.fromParticipantId}-${transfer.toParticipantId}-${index}`}
                              className="flex flex-wrap items-center gap-2 text-sm"
                            >
                              <span className="flex min-w-0 flex-1 items-center gap-1.5">
                                <Avatar name={nameFor(transfer.fromParticipantId)} size="xs" />
                                <span className="truncate text-ink">
                                  {nameFor(transfer.fromParticipantId)}
                                </span>
                                <ArrowRight className="size-3.5 shrink-0 text-ink-tertiary" />
                                <Avatar name={nameFor(transfer.toParticipantId)} size="xs" />
                                <span className="truncate text-ink">
                                  {nameFor(transfer.toParticipantId)}
                                </span>
                                <span className="tabular-nums shrink-0 font-medium text-ink">
                                  {formatMinor(transfer.amountMinor, group.currency)}
                                </span>
                              </span>
                              {!settled && (
                                <Button variant="secondary"
                                  size="sm"
                                  onClick={() =>
                                    act(() =>
                                      api.recordPayment(tripId, { ...transfer, currency: group.currency }),
                                    )
                                  }
                                >
                                  Mark paid
                                </Button>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </section>
            ))}
          </div>
        )}
      </Panel>

      {view.recorded.length > 0 && (
        <Collapsible className="rounded-surface border border-hairline bg-surface-raised">
          <CollapsibleTrigger className="px-4 py-2.5 text-sm text-ink-secondary">
            {view.recorded.length} payment{view.recorded.length === 1 ? "" : "s"} recorded
          </CollapsibleTrigger>
          <CollapsibleContent>
          <ul className="divide-y divide-hairline border-t border-hairline">
            {view.recorded.map((payment) => (
              <li
                key={payment.id}
                className="group flex flex-wrap items-center gap-x-3 px-4 py-2 text-sm"
              >
                <span className="tabular-nums text-ink-secondary">{payment.settledOn}</span>
                <span className="flex min-w-0 flex-1 items-center gap-1.5">
                  <span className="truncate text-ink">{nameFor(payment.fromParticipantId)}</span>
                  <ArrowRight className="size-3.5 shrink-0 text-ink-tertiary" />
                  <span className="truncate text-ink">{nameFor(payment.toParticipantId)}</span>
                </span>
                <span className="tabular-nums text-ink">
                  {formatMinor(payment.amountMinor, payment.currency)}
                </span>
                {!settled && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="opacity-0 max-md:opacity-100 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
                    onClick={() => act(() => api.unrecordPayment(tripId, payment.id))}
                  >
                    Undo
                  </Button>
                )}
              </li>
            ))}
          </ul>
          </CollapsibleContent>
        </Collapsible>
      )}

      {error !== null && (
        <Callout tone="danger" role="alert">
          {error}
        </Callout>
      )}
    </div>
  );
}
