import type { ComponentProps, ReactNode } from "react";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { Card, CardDescription, CardHeader, CardTitle } from "@kujoforall/paper-ui";

/**
 * A bounded region: the kit's card, which is a hairline ring and a whisper of
 * lift. Structure comes from that edge, not from a fill, so a page of panels
 * does not read as a deck of boxes.
 */
export const Panel = ({ className, ...props }: ComponentProps<typeof Card>) => <Card className={cn("bg-surface", className)} {...props} />;

/** A panel's heading: the kit's CardHeader, its title and action on one line and the description under both. */
export function PanelHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <CardHeader action={action} className="border-b border-hairline px-4 py-3">
      <CardTitle as="h2" className="text-body">
        {title}
      </CardTitle>
      {description !== undefined && <CardDescription className="mt-0.5 max-w-prose">{description}</CardDescription>}
    </CardHeader>
  );
}

export const PanelBody = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("px-4 py-3", className)} {...props} />;
