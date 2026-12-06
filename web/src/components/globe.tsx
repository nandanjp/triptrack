import { useEffect, useMemo, useState } from "react";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { type TagColor } from "@kujoforall/paper-ui";

/* A globe drawn in lines, like the route art: meridians and parallels on an
   orthographic sphere, a trip's stops on it, and the dashed great-circle legs
   between them, lifted a little off the surface so they read as flights. It turns
   slowly, and a dot travels the route. Under reduced motion it holds still, turned
   so every stop is in view. No map data: the lines are the whole picture. */

/** `left` puts the name before the dot, where the route does not run. */
type Stop = { name: string; lat: number; lng: number; color: TagColor; left?: boolean };

const STOPS: Stop[] = [
  { name: "Lisbon", lat: 38.72, lng: -9.14, color: "orange", left: true },
  { name: "Cairo", lat: 30.04, lng: 31.24, color: "yellow" },
  { name: "Seoul", lat: 37.57, lng: 126.98, color: "blue" },
];

const TILT = 18; // degrees the north pole leans toward the viewer
const SPEED = 4; // degrees of turn a second
const REST = 58; // the turn that shows every stop, for reduced motion
const rad = (d: number) => (d * Math.PI) / 180;

type V = [number, number, number];
const toVector = (lat: number, lng: number): V => [Math.cos(rad(lat)) * Math.cos(rad(lng)), Math.cos(rad(lat)) * Math.sin(rad(lng)), Math.sin(rad(lat))];

/** A point on (or `lift` above) the sphere, as seen with the globe turned to `turn`: x, y in -1..1, and whether it faces the viewer. */
function project([x0, y0, z0]: V, turn: number, lift = 1): { x: number; y: number; front: boolean } {
  // Turn about the pole, then tilt the pole toward the viewer.
  const t = rad(-turn);
  const x1 = x0 * Math.cos(t) - y0 * Math.sin(t);
  const y1 = x0 * Math.sin(t) + y0 * Math.cos(t);
  const k = rad(TILT);
  const depth = x1 * Math.cos(k) + z0 * Math.sin(k);
  const up = -x1 * Math.sin(k) + z0 * Math.cos(k);
  return { x: y1 * lift, y: -up * lift, front: depth > 0 };
}

/** The visible runs of a line through `points`, as SVG path data in a 200×200 box. */
function path(points: { x: number; y: number; front: boolean }[]): string {
  let d = "";
  let drawing = false;
  for (const p of points) {
    if (!p.front) {
      drawing = false;
      continue;
    }
    d += `${drawing ? "L" : "M"}${(100 + p.x * 90).toFixed(1)} ${(100 + p.y * 90).toFixed(1)}`;
    drawing = true;
  }
  return d;
}

/** Points along the great circle from `a` to `b`, rising to `height` above the surface midway. */
function leg(a: V, b: V, height: number, steps = 48): { v: V; lift: number }[] {
  const omega = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const s = Math.sin(omega);
    const wa = Math.sin((1 - t) * omega) / s;
    const wb = Math.sin(t * omega) / s;
    return { v: [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb] as V, lift: 1 + height * Math.sin(Math.PI * t) };
  });
}

function useTurn(): [number, number] {
  const [state, setState] = useState<[number, number]>([REST, 0]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    // Timed from the first frame's own timestamp. A frame's timestamp is when the
    // frame began, which can be before a performance.now() taken in this effect: the
    // first tick then ran at a negative time, the traveller's place along the route
    // came out as -1, and the globe threw.
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      const seconds = (now - start) / 1000;
      setState([REST - 40 + ((seconds * SPEED) % 360), (seconds / 9) % 1]);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return state;
}

export function Globe({ className }: { className?: string }) {
  const [turn, travel] = useTurn();
  const stops = useMemo(() => STOPS.map((s) => ({ ...s, v: toVector(s.lat, s.lng) })), []);
  const legs = useMemo(() => stops.slice(1).map((s, i) => leg(stops[i]!.v, s.v, 0.08)), [stops]);

  const meridians = Array.from({ length: 12 }, (_, i) => path(Array.from({ length: 61 }, (_, j) => project(toVector(-90 + j * 3, i * 30), turn))));
  const parallels = [-60, -30, 0, 30, 60].map((lat) => path(Array.from({ length: 121 }, (_, j) => project(toVector(lat, j * 3), turn))));
  const routes = legs.map((points) => path(points.map((p) => project(p.v, turn, p.lift))));

  // The traveller: along the whole route, one leg after the other.
  const all = legs.flat();
  const here = all[Math.min(all.length - 1, Math.floor(travel * all.length))]!;
  const plane = project(here.v, turn, here.lift);

  return (
    <svg aria-hidden viewBox="0 0 200 200" className={cn("overflow-visible", className)}>
      <defs>
        {/* Light from the upper left, the same in either theme: a white sheen over an even tint. */}
        <radialGradient id="globe-light" cx="34%" cy="28%" r="70%">
          <stop offset="0" stopColor="white" stopOpacity={0.35} />
          <stop offset="1" stopColor="white" stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={100} cy={100} r={90} fill="color-mix(in oklab, var(--accent) 12%, var(--surface))" stroke="var(--hairline-strong)" />
      <circle cx={100} cy={100} r={90} fill="url(#globe-light)" />
      <g fill="none" stroke="var(--hairline-strong)" strokeWidth={0.5}>
        {meridians.map((d, i) => (
          <path key={`m${i}`} d={d} />
        ))}
        {parallels.map((d, i) => (
          <path key={`p${i}`} d={d} strokeWidth={i === 2 ? 0.8 : 0.5} />
        ))}
      </g>
      <g fill="none" strokeWidth={1.4} strokeLinecap="round" strokeDasharray="2 4">
        {routes.map((d, i) => (
          <path key={i} d={d} stroke={`var(--tag-${stops[i + 1]!.color}-ink)`} />
        ))}
      </g>
      {stops.map((s) => {
        const p = project(s.v, turn);
        if (!p.front) return null;
        const x = 100 + p.x * 90;
        const y = 100 + p.y * 90;
        return (
          <g key={s.name}>
            <circle cx={x} cy={y} r={5} fill={`var(--tag-${s.color}-bg)`} />
            <circle cx={x} cy={y} r={2.2} fill={`var(--tag-${s.color}-ink)`} />
            <text x={s.left ? x - 7 : x + 7} y={y + 3} fontSize={8} textAnchor={s.left ? "end" : "start"} className="fill-ink-secondary font-hand">
              {s.name}
            </text>
          </g>
        );
      })}
      {plane.front && <circle cx={100 + plane.x * 90} cy={100 + plane.y * 90} r={2.6} fill="var(--accent)" stroke="var(--surface)" strokeWidth={1} />}
    </svg>
  );
}
