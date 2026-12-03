import { X } from "lucide-react";
import { summarise, type UploadReport } from "@/lib/photo-upload.ts";
import { Button } from "@/ui/button.tsx";

/* How a batch of photos is going, then what it came to. Files that failed are
   named with the reason, since "3 failed" leaves nothing to act on. */
export function UploadStatus({ report, onDismiss }: { report: UploadReport | null; onDismiss: () => void }) {
  if (report === null) return null;

  return (
    <div className="animate-rise-in rounded-control border border-hairline bg-surface-sunken px-3 py-2.5 text-sm" role="status">
      {report.running ? (
        <>
          <p className="numeric text-ink-secondary">
            Adding {Math.min(report.finished + 1, report.total)} of {report.total}
          </p>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-tint-active">
            <span className="block h-full rounded-full bg-accent transition-[width] duration-300 ease-out-notion" style={{ width: `${(report.finished / report.total) * 100}%` }} />
          </span>
        </>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <p className="numeric text-ink">{summarise(report)}</p>
          <Button variant="ghost" size="icon-sm" aria-label="Dismiss" className="-my-1 shrink-0" onClick={onDismiss}>
            <X />
          </Button>
        </div>
      )}

      {report.failed.length > 0 && (
        <ul className="mt-2 grid gap-0.5 text-caption text-tag-orange-ink">
          {report.failed.map((failure, i) => (
            <li key={`${failure.name}-${i}`} className="break-words">
              {failure.name}: {failure.reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
