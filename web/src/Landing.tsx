import { ArrowRight, BedDouble, CalendarDays, Check, Coins, Link2, MapPin, PenLine, Receipt, Ship, Ticket, TrainFront, Users, Utensils, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { navigate } from "./routing.ts";
import { cn } from "@/lib/utils.ts";
import { ThemeToggle } from "@/components/theme-toggle.tsx";
import { Badge, TAG_COLORS, type TagColor } from "@/ui/badge.tsx";
import { Button } from "@/ui/button.tsx";

/* The public front page. It tells one trip from the first idea to the last
   payment, a chapter at a time as the page scrolls, with a small working picture
   of the app beside each. Everything on it is an example written here: it reads
   and writes nothing. */

const start = () => navigate("/login?new");
const signIn = () => navigate("/login");

// Arrives a moment after its neighbours, so a scene assembles rather than appears.
const after = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });
const tint = (color: TagColor): CSSProperties => ({ backgroundColor: `var(--tag-${color}-bg)`, color: `var(--tag-${color}-ink)` });

/* ── The route: the hero's picture. A line drawn between three stops over a few
      soft shapes of land, a plane travelling it, and scraps of the trip afloat. ── */

const ROUTE = "M64 318 C 150 190, 236 350, 330 236 S 500 110, 580 168";

function Stop({ x, y, color, label, delay }: { x: number; y: number; color: TagColor; label: string; delay: number }) {
  return (
    <g className="animate-pop" style={{ ...after(delay), transformOrigin: `${x}px ${y}px`, transformBox: "view-box" }}>
      <circle cx={x} cy={y} r={15} fill={`var(--tag-${color}-bg)`} />
      <circle cx={x} cy={y} r={6} fill={`var(--tag-${color}-ink)`} />
      <text x={x} y={y - 24} textAnchor="middle" className="fill-ink text-[0.8125rem] font-semibold">
        {label}
      </text>
    </g>
  );
}

function RouteMap() {
  return (
    <svg viewBox="0 0 640 420" role="img" aria-label="A route drawn down the Nile from Aswan through Luxor to Cairo" className="block h-auto w-full overflow-visible">
      {/* Land, as three soft shapes in the theme's tints. */}
      <path d="M20 250 C 40 180, 150 170, 190 230 S 150 380, 70 360 S 4 310, 20 250Z" fill="var(--tag-green-bg)" />
      <path d="M250 190 C 300 120, 420 150, 410 240 S 320 330, 268 290 S 220 240, 250 190Z" fill="var(--tag-yellow-bg)" />
      <path d="M490 110 C 540 60, 630 100, 620 180 S 540 250, 500 210 S 460 150, 490 110Z" fill="var(--tag-blue-bg)" />
      <path d={ROUTE} pathLength={1} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" strokeDasharray="1" className="animate-draw" style={after(300)} />
      <path d={ROUTE} fill="none" stroke="var(--surface)" strokeWidth={3} strokeDasharray="2 12" strokeLinecap="round" opacity={0.55} />
      <Stop x={64} y={318} color="green" label="Aswan" delay={250} />
      <Stop x={330} y={236} color="orange" label="Luxor" delay={900} />
      <Stop x={580} y={168} color="blue" label="Cairo" delay={1500} />
      {/* The plane follows the same line the stroke was drawn along. */}
      <g className="motion-reduce:hidden">
        <g transform="translate(-12 -12)">
          <rect width={24} height={24} rx={7} fill="var(--surface-overlay)" stroke="var(--hairline-strong)" />
          <path d="M17.8 6.2 13.5 10.5 6.5 8.5 5.5 9.5 11 12.5 8.5 15 6.5 14.7 5.8 15.4 8.2 16 8.8 18.4 9.5 17.7 9.2 15.7 11.7 13.2 14.7 18.7 15.7 17.7 13.7 10.7 18 6.4Z" fill="var(--accent)" />
        </g>
        <animateMotion dur="9s" repeatCount="indefinite" path={ROUTE} keyPoints="0;1;1" keyTimes="0;0.8;1" calcMode="linear" />
      </g>
    </svg>
  );
}

function Scrap({ className, style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <div className={cn("absolute animate-bob", className)} style={style}>
      <div className="animate-pop rounded-surface bg-surface-overlay px-3 py-2 text-sm shadow-md" style={style}>
        {children}
      </div>
    </div>
  );
}

/* ── The scenes: one small picture of the app for each chapter. They are drawn
      with the app's own pieces, and each assembles itself when it comes up. ──── */

// The example is a well-known road trip: five travellers crossing Egypt, with an
// appointment in Cairo at the end of it.
const PEOPLE: { name: string; color: TagColor }[] = [
  { name: "Jotaro", color: "purple" },
  { name: "Joseph", color: "yellow" },
  { name: "Avdol", color: "red" },
  { name: "Kakyoin", color: "green" },
  { name: "Polnareff", color: "gray" },
];
const TRIP = "The road to DIO";

function Avatar({ name, color, className, style }: { name: string; color: TagColor; className?: string; style?: CSSProperties }) {
  return (
    <span title={name} className={cn("flex size-8 items-center justify-center rounded-full text-sm font-semibold shadow-[0_0_0_2px_var(--surface)]", className)} style={{ ...tint(color), ...style }}>
      {name.charAt(0)}
    </span>
  );
}

const Row = ({ children, delay, className }: { children: ReactNode; delay: number; className?: string }) => (
  <li className={cn("flex animate-rise items-center gap-2.5 py-1.5", className)} style={after(delay)}>
    {children}
  </li>
);

function NameScene() {
  return (
    <div>
      <p className="text-caption font-medium text-ink-tertiary">New trip</p>
      <p className="mt-2 flex text-h1 text-accent-text">
        <span className="animate-type overflow-hidden whitespace-nowrap">{TRIP}</span>
        <span className="ml-0.5 w-0.5 animate-pulse self-stretch bg-accent" />
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {[
          [CalendarDays, "16 Jan to 27 Jan", "blue"],
          [Coins, "Home currency JPY", "green"],
        ].map(([Icon, label, color], i) => {
          const I = Icon as LucideIcon;
          return (
            <span key={label as string} className="flex animate-pop items-center gap-1.5 rounded-control px-2 py-1 text-sm font-medium" style={{ ...tint(color as TagColor), ...after(1200 + i * 160) }}>
              <I className="size-3.5" />
              {label as string}
            </span>
          );
        })}
      </div>
      <p className="mt-5 animate-rise font-hand text-xl text-ink-secondary" style={after(1700)}>
        fifty days in, one city to go
      </p>
    </div>
  );
}

function PeopleScene() {
  return (
    <div>
      <p className="text-caption font-medium text-ink-tertiary">Who's coming</p>
      <ul className="mt-2">
        {PEOPLE.map((p, i) => (
          <Row key={p.name} delay={i * 160} className="py-1">
            <Avatar {...p} className="animate-pop" style={after(i * 160)} />
            <span className="min-w-0 flex-1 font-medium">{p.name}</span>
            {i === 0 ? <Badge color="blue">owner</Badge> : i < 4 ? <Badge color="green">joined</Badge> : <span className="text-caption text-ink-tertiary">no account needed</span>}
          </Row>
        ))}
      </ul>
      <div className="mt-3 flex animate-rise items-center gap-2 rounded-control bg-tint-hover px-2.5 py-2 text-sm" style={after(950)}>
        <Link2 className="size-4 shrink-0 text-accent-text" />
        <span className="min-w-0 flex-1 truncate text-ink-secondary">triptrack.app/invite/k3Vx…</span>
        <Badge color="gray">7 days</Badge>
      </div>
    </div>
  );
}

const DAYS: { day: string; where: string; entries: [string, string, LucideIcon][] }[] = [
  { day: "Sat 16 Jan", where: "Aswan", entries: [["10:00", "Ferry across the Nile", Ship], ["19:00", "Dinner on the Corniche", Utensils]] },
  { day: "Mon 18 Jan", where: "Luxor", entries: [["09:00", "Valley of the Kings", MapPin]] },
  { day: "Thu 21 Jan", where: "Cairo", entries: [["21:00", "Find the mansion", MapPin]] },
];

function DaysScene({ lived = false }: { lived?: boolean }) {
  let n = 0;
  return (
    <ol>
      {DAYS.map((d, i) => (
        <li key={d.day} className="relative grid grid-cols-[1.75rem_1fr] gap-x-3 pb-4 last:pb-0">
          {i < DAYS.length - 1 && <span aria-hidden className="absolute top-7 bottom-0 left-3.5 -ml-px w-px bg-hairline-strong" />}
          <span className="numeric z-10 flex size-7 animate-pop items-center justify-center rounded-full bg-surface text-caption text-ink-secondary shadow-[inset_0_0_0_1px_var(--hairline-strong)]" style={after(i * 260)}>
            {i + 1}
          </span>
          <div className="min-w-0">
            <p className="flex animate-rise items-baseline justify-between gap-2 text-sm font-medium" style={after(i * 260)}>
              {d.day}
              <span className="text-caption font-normal text-ink-tertiary">{d.where}</span>
            </p>
            <ul>
              {d.entries.map(([time, title, Icon]) => {
                const k = n++;
                // On the trip itself, the first three are ticked off as they happen.
                const done = lived && k < 3;
                return (
                  <Row key={title} delay={i * 260 + 140 + k * 60} className="text-sm">
                    {lived ? (
                      <span className={cn("flex size-4 shrink-0 items-center justify-center rounded-full", done ? "animate-pop bg-accent text-accent-ink" : "shadow-[inset_0_0_0_1.5px_var(--hairline-strong)]")} style={after(500 + k * 320)}>
                        {done && <Check className="size-2.5" strokeWidth={3.5} />}
                      </span>
                    ) : (
                      <Icon className="size-3.5 shrink-0 text-ink-tertiary" />
                    )}
                    <span className="numeric w-10 shrink-0 text-ink-tertiary">{time}</span>
                    <span className={cn("min-w-0 flex-1 truncate", done && "text-ink-secondary")}>{title}</span>
                  </Row>
                );
              })}
            </ul>
          </div>
        </li>
      ))}
      {lived && (
        <li className="mt-2 animate-rise font-hand text-xl text-ink-secondary" style={after(1600)}>
          three down, one mansion to go
        </li>
      )}
    </ol>
  );
}

const BOOKINGS: [LucideIcon, TagColor, string, string, string][] = [
  [BedDouble, "purple", "Hotel on the Nile, Aswan", "16 Jan to 18 Jan · 2 nights", "SPW-1989"],
  [TrainFront, "blue", "Sleeper train, Luxor to Cairo", "20 Jan · 21:15 to 06:40", "ORA-0321"],
  [Ticket, "pink", "Karnak by night", "18 Jan · 19:30", "5 seats"],
];

function BookingsScene() {
  return (
    <ul className="flex flex-col gap-2">
      {BOOKINGS.map(([Icon, color, title, when, code], i) => (
        <li key={title} className="flex animate-rise items-stretch overflow-hidden rounded-surface bg-surface shadow-sm" style={after(i * 200)}>
          <span className="flex w-11 shrink-0 items-center justify-center" style={tint(color)}>
            <Icon className="size-5" />
          </span>
          <span className="min-w-0 flex-1 px-3 py-2">
            <span className="block truncate text-sm font-medium">{title}</span>
            <span className="numeric block truncate text-caption text-ink-secondary">{when}</span>
          </span>
          {/* The stub: a dashed tear line and the code you would be asked for. */}
          <span className="numeric flex shrink-0 items-center border-l border-dashed border-hairline-strong px-3 font-mono text-caption text-ink-secondary max-sm:hidden">{code}</span>
        </li>
      ))}
    </ul>
  );
}

const SPENT: [string, string, string, number][] = [
  ["Hotel, two nights", "Joseph paid", "$600.00", 1],
  ["Sleeper train", "Joseph paid", "$250.00", 0.42],
  ["Dinner on the Corniche", "Polnareff paid", "E£1,500", 0.2],
];

function MoneyScene() {
  return (
    <div>
      <ul>
        {SPENT.map(([what, who, amount, share], i) => (
          <Row key={what} delay={i * 180} className="flex-wrap text-sm">
            <Receipt className="size-3.5 shrink-0 text-ink-tertiary" />
            <span className="min-w-0 flex-1 truncate">{what}</span>
            <span className="text-caption text-ink-tertiary max-sm:hidden">{who}</span>
            <span className="numeric font-medium">{amount}</span>
            <span className="h-1 basis-full overflow-hidden rounded-full bg-tint-active">
              <span className="block h-full origin-left animate-grow rounded-full bg-accent" style={{ width: `${share * 100}%`, ...after(300 + i * 180) }} />
            </span>
          </Row>
        ))}
      </ul>
      <div className="mt-3 animate-rise rounded-surface bg-surface-sunken p-3" style={after(900)}>
        <p className="text-caption text-ink-tertiary">In dollars, four payments of $170 clear it</p>
        {[
          ["Jotaro", "purple", "$170.00"],
          ["Kakyoin", "green", "$170.00"],
        ].map(([name, color, amount], i) => (
          <p key={name} className="mt-2 flex animate-rise items-center gap-2 text-sm" style={after(1100 + i * 200)}>
            <Avatar name={name!} color={color as TagColor} className="size-6 text-caption" />
            <ArrowRight className="size-3.5 text-ink-tertiary" />
            <Avatar name="Joseph" color="yellow" className="size-6 text-caption" />
            <span className="numeric min-w-0 flex-1 font-medium whitespace-nowrap text-tag-green-ink">{amount}</span>
            <Badge color="gray" className="max-[24rem]:hidden">
              mark paid
            </Badge>
          </p>
        ))}
      </div>
    </div>
  );
}

function ShareScene() {
  return (
    <div>
      <div className="flex animate-rise items-center gap-2 rounded-control bg-accent-tint px-2.5 py-2 text-sm text-accent-text">
        <Link2 className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate font-medium">triptrack.app/s/Uk9zS…</span>
        <span className="animate-pop rounded-[0.1875rem] bg-accent px-1.5 text-caption font-medium text-accent-ink" style={after(700)}>
          copied
        </span>
      </div>
      <div className="mt-3 animate-rise rounded-surface bg-surface p-3 shadow-sm" style={after(350)}>
        <p className="text-body font-semibold">{TRIP}</p>
        <p className="numeric text-caption text-ink-secondary">16 Jan to 27 Jan · Aswan, Luxor, Cairo</p>
        <ul className="mt-2 text-sm">
          {["Ferry across the Nile", "Valley of the Kings", "Find the mansion"].map((t, i) => (
            <Row key={t} delay={600 + i * 120}>
              <span className="size-1.5 shrink-0 rounded-full bg-accent" />
              <span className="truncate">{t}</span>
            </Row>
          ))}
        </ul>
      </div>
      <p className="mt-3 animate-rise font-hand text-xl text-ink-secondary" style={after(1100)}>
        the plan, not the money
      </p>
    </div>
  );
}

type Chapter = { icon: LucideIcon; color: TagColor; title: string; body: string; scene: () => ReactNode };

// A trip, in the order it happens.
const CHAPTERS: Chapter[] = [
  { icon: PenLine, color: "blue", title: "Give it a name", body: "A trip starts as a name and maybe some dates. Leave the dates out and it is still a trip: you can plan the days before you know which days they are.", scene: () => <NameScene /> },
  { icon: Users, color: "pink", title: "Bring your people", body: "Add everyone by name. Send a link to those who want to follow along; the ones who never sign up still get counted in the plans and the split.", scene: () => <PeopleScene /> },
  { icon: CalendarDays, color: "orange", title: "Sketch the days", body: "Rough areas, then days, then what happens on each. Moved the flight by a week? Shift every day at once and the plan comes with it.", scene: () => <DaysScene /> },
  { icon: Ticket, color: "purple", title: "Book ahead", body: "Stays, trains and tickets in one registry, each with the code you will be asked for at the desk. Pin a stay to the nights it covers.", scene: () => <BookingsScene /> },
  { icon: Check, color: "green", title: "Live it", body: "On the trip, tick things off as they happen. Skip what got rained out and note what you did instead. The plan becomes the record.", scene: () => <DaysScene lived /> },
  { icon: Coins, color: "yellow", title: "Split it fairly", body: "Log who paid and whose it was, in whatever currency it was paid in. triptrack works out who owes whom and the fewest payments that settle it.", scene: () => <MoneyScene /> },
  { icon: Link2, color: "red", title: "Pass it on", body: "Share a read-only link to the itinerary with anyone. What it cost, who went and what was booked stay with you.", scene: () => <ShareScene /> },
];

/* The frame every scene sits in: the app's window, in miniature. */
function Stage({ index }: { index: number }) {
  const chapter = CHAPTERS[index]!;
  return (
    <div className="overflow-hidden rounded-overlay bg-surface-overlay shadow-dialog">
      <div className="flex h-9 items-center gap-2 bg-surface-sunken px-3 shadow-[inset_0_-1px_0_var(--hairline)]">
        <span className="flex gap-1.5" aria-hidden>
          {(["red", "yellow", "green"] as const).map((c) => (
            <i key={c} className="size-2.5 rounded-full" style={{ backgroundColor: `var(--tag-${c}-ink)` }} />
          ))}
        </span>
        <span className="min-w-0 flex-1 truncate text-center text-caption text-ink-tertiary">{TRIP} · {chapter.title.toLowerCase()}</span>
        <span className="flex -space-x-1.5">
          {PEOPLE.slice(0, index === 0 ? 1 : 5).map((p) => (
            <Avatar key={p.name} {...p} className="size-5 text-[0.625rem]" />
          ))}
        </span>
      </div>
      {/* Keyed by chapter, so each scene mounts fresh and plays its arrival. */}
      <div key={index} className="min-h-80 animate-rise-in p-5 sm:p-6">
        {chapter.scene()}
      </div>
    </div>
  );
}

/* Which chapter sits in the middle of the window. */
function useActive(count: number) {
  const refs = useRef<(HTMLElement | null)[]>([]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
      },
      // A thin band across the middle of the window: whichever chapter crosses it is the one.
      { rootMargin: "-48% 0px -48% 0px" },
    );
    refs.current.slice(0, count).forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [count]);
  return { active, refs };
}

/* Mounts its children the first time it scrolls into view, so their arrival plays
   when it can be seen. */
function WhenSeen({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && setSeen(true), { rootMargin: "0px 0px -15% 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={className}>
      {seen && children}
    </div>
  );
}

function Wordmark() {
  return (
    <span className="flex shrink-0 items-center gap-2">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-control bg-accent text-sm font-bold text-accent-ink">T</span>
      <span className="text-lg font-bold tracking-tight">triptrack</span>
    </span>
  );
}

export function Landing() {
  const { active, refs } = useActive(CHAPTERS.length);

  return (
    <div className="overflow-x-clip">
      <div className="mx-auto w-full max-w-[72rem] px-5 sm:px-8">
        <nav aria-label="Site" className="flex h-14 items-center gap-2">
          <span className="min-w-0 flex-1">
            <Wordmark />
          </span>
          <ThemeToggle />
          <Button variant="ghost" onClick={signIn} className="max-[26rem]:hidden">
            Sign in
          </Button>
          <Button variant="primary" onClick={start}>
            Start a trip
          </Button>
        </nav>

        <header className="grid items-center gap-x-10 gap-y-10 pt-8 pb-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pt-14 lg:pb-24">
          <div>
            <p className="animate-rise font-hand text-2xl text-accent-text">from the first idea to the last e-transfer</p>
            <h1 className="mt-3 animate-rise text-[clamp(2.75rem,6.5vw,4.75rem)] leading-[1.02] font-bold tracking-[-0.04em] text-balance" style={after(80)}>
              Plan it. Live it. Settle up.
            </h1>
            <p className="mt-5 max-w-[30rem] animate-rise text-lg text-ink-secondary" style={after(160)}>
              One place for a trip with other people: the days, the bookings, who came, and who owes whom when you are home.
            </p>
            <div className="mt-7 flex animate-rise flex-wrap items-center gap-3" style={after(240)}>
              <Button variant="primary" size="lg" onClick={start}>
                Start a trip
                <ArrowRight />
              </Button>
              <Button size="lg" onClick={() => document.getElementById("story")?.scrollIntoView({ behavior: "smooth" })}>
                See how a trip goes
              </Button>
            </div>
            <ul className="mt-8 flex animate-rise flex-wrap gap-x-5 gap-y-2 text-sm text-ink-secondary" style={after(320)}>
              {["Friends need no account", "Every currency kept as it was spent", "Yours, on your own server"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-tag-green-ink" strokeWidth={2.5} />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative">
            {/* Colour behind the map, blurred until it is only a glow. */}
            <div aria-hidden className="absolute -inset-6 -z-10 opacity-70 blur-3xl" style={{ background: "radial-gradient(40% 50% at 25% 65%, var(--tag-green-bg), transparent), radial-gradient(40% 50% at 55% 45%, var(--tag-yellow-bg), transparent), radial-gradient(40% 50% at 85% 30%, var(--tag-blue-bg), transparent)" }} />
            <RouteMap />
            <Scrap className="top-[4%] left-[2%] max-sm:-top-[8%]" style={after(1300)}>
              <span className="flex items-center gap-2">
                <TrainFront className="size-4 text-tag-blue-ink" />
                <span className="numeric font-medium">Sleeper 21:15</span>
              </span>
            </Scrap>
            <Scrap className="right-[2%] bottom-[6%] max-sm:-bottom-[6%]" style={after(1700)}>
              <span className="flex items-center gap-2">
                <Receipt className="size-4 text-tag-orange-ink" />
                <span className="numeric font-medium">E£1,500</span>
                <span className="text-ink-tertiary">÷ 5</span>
              </span>
            </Scrap>
            <Scrap className="bottom-[2%] left-[18%] max-sm:hidden" style={after(2000)}>
              <span className="flex items-center gap-2">
                <span className="flex -space-x-2">
                  {PEOPLE.map((p) => (
                    <Avatar key={p.name} {...p} className="size-6 text-caption" />
                  ))}
                </span>
                <span className="font-medium">5 going</span>
              </span>
            </Scrap>
          </div>
        </header>

        <section id="story" aria-labelledby="story-title" className="scroll-mt-6">
          <div className="max-w-[40rem]">
            <p className="text-caption font-semibold tracking-wider text-accent-text uppercase">One trip, start to finish</p>
            <h2 id="story-title" className="mt-2 text-[clamp(1.75rem,4vw,2.5rem)] leading-tight font-bold tracking-[-0.025em] text-balance">
              Follow five travellers across Egypt, from a name to a settled bill
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-x-14 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
            <ol className="relative">
              {CHAPTERS.map((chapter, i) => (
                <li
                  key={chapter.title}
                  ref={(el) => {
                    refs.current[i] = el;
                  }}
                  data-index={i}
                  className="relative flex flex-wrap gap-x-5 gap-y-5 py-8 [--pad:17vh] first:[--pad:6vh] lg:flex-nowrap lg:pt-(--pad) lg:pb-[17vh]"
                >
                  {/* The spine of the story, drawn a chapter at a time: down to this
                      chapter's icon, and on from it to the next. It is filled as far as
                      the chapter in view. */}
                  {i > 0 && <span aria-hidden className={cn("absolute top-0 left-5 -ml-px h-[calc(var(--pad)+1.25rem)] w-0.5 transition-colors duration-500 max-lg:hidden", i <= active ? "bg-accent" : "bg-tint-active")} />}
                  {i < CHAPTERS.length - 1 && <span aria-hidden className={cn("absolute top-[calc(var(--pad)+1.25rem)] bottom-0 left-5 -ml-px w-0.5 transition-colors duration-500 max-lg:hidden", i < active ? "bg-accent" : "bg-tint-active")} />}
                  <span className={cn("z-10 flex size-10 shrink-0 items-center justify-center rounded-surface shadow-[0_0_0_4px_var(--surface)] transition-[transform,filter] duration-300 ease-out-notion", i === active ? "lg:scale-110" : "lg:saturate-50")} style={tint(chapter.color)}>
                    <chapter.icon className="size-5" />
                  </span>
                  <div className={cn("min-w-0 flex-1 transition-opacity duration-300", i !== active && "lg:opacity-40")}>
                    <p className="numeric text-caption font-medium text-ink-tertiary">
                      {i + 1} of {CHAPTERS.length}
                    </p>
                    <h3 className="text-h2">{chapter.title}</h3>
                    <p className="mt-2 max-w-[28rem] text-ink-secondary">{chapter.body}</p>
                  </div>
                  {/* On a narrow screen there is no room beside the words, so each
                      chapter carries its own picture under them, the full width of
                      the page. */}
                  <WhenSeen className="min-h-72 basis-full lg:hidden">
                    <Stage index={i} />
                  </WhenSeen>
                </li>
              ))}
            </ol>

            {/* On a wide screen one picture stays put and changes with the chapter. */}
            <div className="max-lg:hidden">
              <div className="sticky top-[16vh] py-[4vh]">
                <div aria-hidden className="absolute inset-0 -z-10 opacity-60 blur-3xl transition-[background] duration-700" style={{ background: `radial-gradient(60% 60% at 50% 45%, var(--tag-${CHAPTERS[active]!.color}-bg), transparent)` }} />
                <Stage index={active} />
              </div>
            </div>
          </div>
        </section>

        <section className="relative mt-20 overflow-hidden rounded-[1.25rem] bg-surface-sunken px-6 py-14 text-center sm:px-10">
          <svg aria-hidden viewBox="0 0 640 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-16 w-full opacity-40">
            <path d="M-10 90 C 120 10, 220 120, 330 60 S 540 0, 650 50" fill="none" stroke="var(--accent)" strokeWidth={2} strokeDasharray="3 10" strokeLinecap="round" />
          </svg>
          <div className="relative">
            <h2 className="text-[clamp(1.75rem,4vw,2.5rem)] leading-tight font-bold tracking-[-0.025em] text-balance">Where to next?</h2>
            <p className="mx-auto mt-3 max-w-[28rem] text-ink-secondary">Name the trip now. The dates, the people and the plan can catch up.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button variant="primary" size="lg" onClick={start}>
                Start a trip
                <ArrowRight />
              </Button>
              <Button size="lg" onClick={signIn}>
                I have an account
              </Button>
            </div>
          </div>
        </section>

        <footer className="flex flex-wrap items-center gap-x-6 gap-y-4 py-10">
          <div className="min-w-0 flex-1">
            <Wordmark />
            <p className="mt-1.5 text-sm text-ink-secondary">Everything on this page is an example. Real trips are private to the people on them.</p>
          </div>
          <ul aria-hidden className="flex gap-1.5">
            {TAG_COLORS.map((color) => (
              <li key={color} className="size-3 rounded-full" style={{ backgroundColor: `var(--tag-${color}-ink)` }} />
            ))}
          </ul>
        </footer>
      </div>
    </div>
  );
}
