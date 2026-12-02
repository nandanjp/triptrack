import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils.ts";
import { Card } from "@/ui/card.tsx";

/**
 * A bounded region: the kit's card, which is a hairline ring and a whisper of
 * lift. Structure comes from that edge, not from a fill, so a page of panels
 * does not read as a deck of boxes.
 */
export const Panel = ({ className, ...props }: ComponentProps<typeof Card>) => <Card className={cn("bg-surface", className)} {...props} />;

export function PanelHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 border-b border-hairline px-4 py-3">
      <div className="min-w-0 flex-1">
        <h2 className="text-body font-semibold">{title}</h2>
        {description !== undefined && <p className="mt-0.5 max-w-prose text-sm text-ink-secondary">{description}</p>}
      </div>
      {action !== undefined && <div className="shrink-0">{action}</div>}
    </header>
  );
}

export const PanelBody = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("px-4 py-3", className)} {...props} />;

/** An empty screen is an invitation to act, so it names the action. */
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-start gap-3 px-4 py-8">
      <p className="max-w-prose font-hand text-xl text-ink-secondary">{children}</p>
      {action}
    </div>
  );
}
