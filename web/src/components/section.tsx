import type { ComponentProps, ReactNode } from "react";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { Card } from "@kujoforall/paper-ui";

/**
 * A bounded region: the kit's card, which is a hairline ring and a whisper of
 * lift. Structure comes from that edge, not from a fill, so a page of panels
 * does not read as a deck of boxes.
 */
export const Panel = ({ className, ...props }: ComponentProps<typeof Card>) => <Card className={cn("bg-surface", className)} {...props} />;

export function PanelHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    // The title and its action share the first line; the description runs the full
    // width under them. Beside the action, on a phone, it was squeezed to seven lines.
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-hairline px-4 py-3">
      <h2 className="text-body font-semibold">{title}</h2>
      {action !== undefined && <div className="shrink-0">{action}</div>}
      {description !== undefined && <p className="col-span-full mt-0.5 max-w-prose text-sm text-ink-secondary">{description}</p>}
    </header>
  );
}

export const PanelBody = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("px-4 py-3", className)} {...props} />;
