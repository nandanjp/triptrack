import { useState } from "react";
import { Button } from "@/ui/button.tsx";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui/dialog.tsx";

export type Confirmation = {
  title: string;
  /** What goes with it, since that is the part a slip of the finger cannot see. */
  description: string;
  label: string;
  run: () => Promise<unknown>;
};

/**
 * The pause before a delete that takes other things with it. Open while
 * `request` is set; a failure stays on screen instead of closing over it.
 */
export function ConfirmDialog({ request, onClose }: { request: Confirmation | null; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setError(null);
    onClose();
  };

  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{request?.title}</DialogTitle>
          <DialogDescription>{request?.description}</DialogDescription>
        </DialogHeader>
        <DialogBody className="py-2">{error !== null && <p className="text-sm text-danger">{error}</p>}</DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={close}>
            Keep it
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => {
              if (request === null) return;
              setBusy(true);
              request
                .run()
                .then(close)
                .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
                .finally(() => setBusy(false));
            }}
          >
            {busy ? "Working" : request?.label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
