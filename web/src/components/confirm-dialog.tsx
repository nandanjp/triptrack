import { useConfirm, useToast } from "@kujoforall/paper-ui";

export type Confirmation = {
  title: string;
  /** What goes with it, since that is the part a slip of the finger cannot see. */
  description: string;
  label: string;
  run: () => Promise<unknown>;
};

/**
 * The pause before a delete that takes other things with it: the kit's confirm,
 * then the work, and the kit's toast if the work fails.
 */
export function useConfirmed(): (request: Confirmation) => Promise<void> {
  const confirm = useConfirm();
  const toast = useToast();
  return async ({ title, description, label, run }) => {
    if (!(await confirm({ title, description, confirmLabel: label, cancelLabel: "Keep it", danger: true }))) return;
    try {
      await run();
    } catch (e: unknown) {
      toast({ tone: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };
}
