import { useState } from "react";
import { api, type TripShare } from "./api.ts";
import { Button, Callout, CopyButton, Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input } from "@kujoforall/paper-ui";

export function ShareDialog({
  tripId,
  share,
  open,
  onOpenChange,
  onChange,
}: {
  tripId: string;
  share: TripShare | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
      onChange();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share this itinerary</DialogTitle>
          <DialogDescription>
            Anyone with the link can read the day-by-day plan without an account. What it cost,
            who is going and what is booked stay private.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">

        {share === null ? (
          <p className="text-sm text-ink-secondary">
            Sharing is off. Turning it on creates a link you can send to anyone.
          </p>
        ) : (
          <div className="grid gap-2">
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={share.url}
                onFocus={(e) => e.currentTarget.select()}
                className="font-mono"
              />
              <CopyButton variant="secondary" size="md" value={share.url}>
                Copy
              </CopyButton>
            </div>
            <p className="text-sm text-ink-secondary">
              Anyone who has this link keeps access until you turn sharing off or make a new
              link.
            </p>
          </div>
        )}

        {error !== null && (
        <Callout tone="danger" role="alert">
          {error}
        </Callout>
      )}

        </DialogBody>

        <DialogFooter>
          {share !== null && (
            <Button
              variant="danger-ghost"
              className="mr-auto"
              disabled={busy}
              onClick={() => act(() => api.stopSharing(tripId))}
            >
              Stop sharing
            </Button>
          )}
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Done
          </Button>
          <Button variant="primary" disabled={busy} onClick={() => act(() => api.startSharing(tripId))}>
            {share === null ? "Create link" : "Make a new link"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
