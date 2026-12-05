import type { CSSProperties } from "react";
import { Plane } from "lucide-react";
import { AvatarStack, Badge, Card, ProgressBar } from "@kujoforall/paper-ui";
import { BOOKING_KINDS } from "@/components/booking-kinds.ts";
import { Globe } from "@/components/globe.tsx";
import { IconTile } from "@/components/icon-tile.tsx";
import { ENTRY_KINDS } from "@/components/kind-picker.tsx";

/* Beside the sign-in on a wide screen: a globe with a trip's route on it, and a
   small piece of the app in front, made of the same parts as the real thing (a
   trip, one day's plans, a booking, who owes whom). Scenery only: hidden from
   assistive technology and out of the tab order. */

const PLANS = [
  { kind: "place", time: "09:00", title: "Pena Palace, before the queue" },
  { kind: "meal", time: "13:30", title: "Lunch at Tascantiga" },
  { kind: "activity", time: "17:00", title: "Cabo da Roca at sunset" },
] as const;

const rise = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms`, animationFillMode: "both" });

export function SignInScene() {
  const stay = BOOKING_KINDS.find((k) => k.value === "lodging")!;
  return (
    <div aria-hidden inert className="flex h-full flex-col items-center justify-center gap-2 px-10 py-12 select-none">
      <Globe className="w-[min(30rem,90%)] animate-rise" />

      <Card className="-mt-20 w-full max-w-sm -rotate-1 bg-surface shadow-popover animate-rise" style={rise(250)}>
        <div className="flex items-center gap-3 border-b border-hairline px-4 py-3">
          <IconTile icon={Plane} color="blue" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-accent-text">Lisbon to Seoul</p>
            <p className="text-caption text-ink-tertiary tabular-nums">14 – 28 Dec · 14 nights</p>
          </div>
          <AvatarStack people={[{ name: "Jotaro" }, { name: "Joseph" }, { name: "Avdol" }, { name: "Kakyoin" }]} size="xs" />
        </div>

        <div className="px-4 py-3">
          <p className="mb-2 flex items-baseline justify-between text-sm">
            <span className="font-medium">Day 3 · Wed 16 Dec</span>
            <span className="font-hand text-base text-ink-tertiary">Sintra</span>
          </p>
          <ul className="grid gap-1.5">
            {PLANS.map((plan, i) => {
              const kind = ENTRY_KINDS[plan.kind];
              return (
                <li key={plan.title} className="flex items-center gap-2 text-sm animate-rise-in" style={rise(500 + i * 120)}>
                  <IconTile icon={kind.icon} color={kind.color} size="sm" />
                  <span className="w-11 shrink-0 text-caption text-ink-tertiary tabular-nums">{plan.time}</span>
                  <span className="min-w-0 truncate">{plan.title}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-center gap-2 text-caption text-ink-secondary">
            <IconTile icon={stay.icon} color={stay.color} size="sm" />
            Casa do Bairro
            <Badge color="purple" size="sm">
              2 more nights
            </Badge>
          </p>
        </div>

        <div className="flex items-center gap-3 border-t border-hairline px-4 py-3 text-caption text-ink-secondary">
          <ProgressBar size="sm" value={6} max={9} label="Plans done" className="w-16" />
          <span className="tabular-nums">6 of 9 done</span>
          <span className="ml-auto tabular-nums">
            Avdol owes Joseph <span className="font-medium text-tag-green-ink">$170</span>
          </span>
        </div>
      </Card>
    </div>
  );
}
