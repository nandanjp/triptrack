import { Check } from "lucide-react";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/ui/dialog.tsx";
import { cn } from "@/lib/utils.ts";

/* Where a sequence of steps stands: done ones ticked, the current one ringed,
 the rest waiting. Numbered because it is a sequence; do not use it for
 things that are merely a list. Labels drop away on a narrow screen. */
export function Stepper({ steps, step, className }: { steps: readonly string[]; step: number; className?: string }) {
  return (
    <ol className={cn("flex items-center gap-2 text-sm", className)}>
      {steps.map((label, index) => (
        <li key={label} className="flex items-center gap-2">
          {index > 0 && <span aria-hidden className={cn("h-px w-5 transition-colors duration-200 sm:w-8", index <= step ? "bg-accent" : "bg-hairline-strong")} />}
          <span
            aria-current={index === step ? "step" : undefined}
            className={cn(
              "flex items-center gap-1.5 transition-colors duration-200",
              index === step ? "font-medium text-ink" : index < step ? "text-ink-secondary" : "text-ink-tertiary",
            )}
          >
            <span
              className={cn(
                "flex size-5 items-center justify-center rounded-full text-caption font-medium tabular-nums transition-colors duration-200",
                index < step
                  ? "bg-accent text-accent-ink"
                  : index === step
                   ? "bg-accent-tint text-accent-text shadow-[inset_0_0_0_1px_var(--accent)]"
                   : "bg-tint-active text-ink-tertiary",
              )}
            >
              {index < step ? <Check className="size-3" /> : index + 1}
            </span>
            <span className="max-sm:hidden">{label}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/* A dialog that is several steps long: choose, review, send, done.

 It keeps one size while its content changes, so nothing jumps. The header
 holds the stepper and a title; the body is whatever the current step is,
 and slides in from the side the step came from; the footer holds the
 buttons, which you supply per step.

 You own `step`. Derive it from what there is where you can (files chosen
 but not sent, work in flight, work finished) instead of advancing it by
 hand: then closing and reopening lands on the right step for free. */
export function StepDialog({
  open,
  onOpenChange,
  steps,
  step,
  title,
  description,
  banner,
  children,
  footer,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  steps: readonly string[];
  step: number;
  title: ReactNode;
  description?: ReactNode;
  /** Between the header and the body: a progress bar, a warning. */
  banner?: ReactNode;
  children: ReactNode;
  footer: ReactNode;
  className?: string;
}) {
  // Which way the last change went, so the new step arrives from that side.
  const last = useRef(step);
  const from = step >= last.current ? 1 : -1;
  useEffect(() => {
    last.current = step;
  }, [step]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("flex h-[min(46rem,90dvh)] max-w-4xl flex-col overflow-hidden", className)} aria-describedby={undefined}>
        <header className="shrink-0 px-6 pt-5 pr-14">
          <Stepper steps={steps} step={step} />
          <DialogTitle className="mt-4 text-h2">{title}</DialogTitle>
          {/* Always there, so the body does not shift when a step has nothing to say. */}
          <DialogDescription className="min-h-5">{description}</DialogDescription>
          {banner}
        </header>

        <div key={step} className="min-h-0 flex-1 animate-step-in overflow-y-auto overscroll-contain px-6 py-4" style={{ "--from": from } as CSSProperties}>
          {children}
        </div>

        <footer className="flex shrink-0 items-center gap-2 px-6 py-4 shadow-[inset_0_1px_0_var(--hairline)]">{footer}</footer>
      </DialogContent>
    </Dialog>
  );
}
