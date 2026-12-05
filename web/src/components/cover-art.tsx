import type { TripColor, TripCover } from "../../../src/trips/look.ts";
import { RouteArt } from "@/components/route-art.tsx";
import { cn } from "@kujoforall/paper-ui/lib/utils";

const SKYLINE = [
  [96, 18, 30],
  [118, 22, 52],
  [144, 14, 38],
  [162, 26, 64],
  [192, 16, 44],
  [212, 24, 34],
  [240, 18, 56],
  [262, 22, 40],
  [288, 16, 26],
] as const;

/* The scenery along a trip's cover, in the trip's colour. Five small drawings share
   one frame, so the cover keeps its shape whichever is chosen. Decoration only. */
export function CoverArt({ cover, color, className }: { cover: TripCover; color: TripColor; className?: string }) {
  if (cover === "route") return <RouteArt color={color} className={className} />;

  const ink = `var(--tag-${color}-ink)`;

  return (
    <svg aria-hidden viewBox="0 0 320 80" preserveAspectRatio="xMaxYMax meet" className={cn("animate-fade-in overflow-hidden", className)}>
      {cover === "peaks" && (
        <>
          <circle cx={262} cy={22} r={9} fill={ink} opacity={0.4} className="animate-pop" style={{ transformOrigin: "262px 22px", transformBox: "view-box" }} />
          <path d="M70 80 L140 28 L170 52 L212 14 L300 80 Z" fill={ink} opacity={0.2} />
          <path d="M212 14 L226 30 L214 27 L206 34 L200 25 Z" fill={ink} opacity={0.35} />
          <path d="M20 80 L84 42 L116 62 L164 34 L236 80 Z" fill={ink} opacity={0.38} />
        </>
      )}

      {cover === "waves" && (
        <>
          <path d="M214 30 L214 8 L234 26 Z M210 30 L210 14 L198 28 Z" fill={ink} opacity={0.5} />
          <path d="M194 33 L238 33 L230 41 L202 41 Z" fill={ink} opacity={0.5} />
          {[44, 58, 72].map((y, i) => (
            <path
              key={y}
              d={`M${40 + i * 14} ${y} q 12 -9 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0`}
              fill="none"
              stroke={ink}
              strokeWidth={2}
              strokeLinecap="round"
              opacity={0.55 - i * 0.14}
            />
          ))}
        </>
      )}

      {cover === "skyline" && (
        <>
          <circle cx={226} cy={20} r={7} fill={ink} opacity={0.3} />
          {SKYLINE.map(([x, w, h], i) => (
            <rect key={x} x={x} y={80 - h} width={w} height={h} rx={1.5} fill={ink} opacity={i % 2 === 0 ? 0.22 : 0.36} />
          ))}
          {[
            [168, 24],
            [178, 24],
            [168, 34],
            [178, 44],
            [124, 36],
            [132, 46],
            [246, 32],
            [246, 42],
          ].map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width={4} height={5} rx={0.5} fill={ink} opacity={0.55} />
          ))}
        </>
      )}

      {cover === "sunrise" && (
        <>
          <circle cx={230} cy={80} r={56} fill="none" stroke={ink} strokeWidth={1.5} strokeDasharray="2 8" strokeLinecap="round" opacity={0.4} />
          <circle cx={230} cy={80} r={42} fill={ink} opacity={0.14} />
          <circle cx={230} cy={80} r={28} fill={ink} opacity={0.34} />
          <path d="M120 79 H316" stroke={ink} strokeWidth={2} strokeLinecap="round" opacity={0.5} />
          <path d="M136 66 h22 M150 54 h14 M296 62 h18" stroke={ink} strokeWidth={2} strokeLinecap="round" opacity={0.3} />
        </>
      )}
    </svg>
  );
}
