import { type TagColor } from "@kujoforall/paper-ui";
import { cn } from "@kujoforall/paper-ui/lib/utils";

/* A dashed route between three stops: the app's one piece of scenery, drawn in
   whichever tag colour the thing it decorates has. */
export function RouteArt({ color, className }: { color: TagColor; className?: string }) {
  const ink = `var(--tag-${color}-ink)`;
  const path = "M8 62 C 70 10, 120 86, 180 44 S 280 6, 312 30";
  return (
    <svg aria-hidden viewBox="0 0 320 80" className={cn("overflow-visible", className)}>
      <path d={path} pathLength={1} fill="none" stroke={ink} strokeWidth={2} strokeLinecap="round" strokeDasharray="1" className="animate-draw" opacity={0.25} />
      <path d={path} fill="none" stroke={ink} strokeWidth={2} strokeLinecap="round" strokeDasharray="2 9" />
      {[
        [8, 62],
        [180, 44],
        [312, 30],
      ].map(([x, y], i) => (
        <g key={i} className="animate-pop" style={{ animationDelay: `${200 + i * 350}ms`, transformOrigin: `${x}px ${y}px`, transformBox: "view-box" }}>
          <circle cx={x} cy={y} r={9} fill={`var(--tag-${color}-bg)`} />
          <circle cx={x} cy={y} r={4} fill={ink} />
        </g>
      ))}
    </svg>
  );
}
