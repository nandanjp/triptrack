import { useCallback, useState } from "react";
import { api } from "../api.ts";
import { preparePhoto } from "./photo-prep.ts";

export type UploadReport = {
  total: number;
  /** Files dealt with so far, whatever became of them. */
  finished: number;
  added: number;
  /** Already on the trip: the same file, chosen again. */
  repeated: number;
  failed: { name: string; reason: string }[];
  running: boolean;
};

/**
 * Adds photos to a trip one at a time. One at a time on purpose: each file is
 * decoded whole to be resized, and several 24 MP pictures decoded at once is
 * how a phone's tab runs out of memory.
 */
export function usePhotoUpload(tripId: string, onAdded: () => void) {
  const [report, setReport] = useState<UploadReport | null>(null);

  const add = useCallback(
    async (files: File[], dayId?: string) => {
      if (files.length === 0) return;
      const next: UploadReport = { total: files.length, finished: 0, added: 0, repeated: 0, failed: [], running: true };
      setReport({ ...next });

      for (const file of files) {
        try {
          const photo = await api.addPhoto(tripId, await preparePhoto(file), dayId);
          if (photo.duplicate === true) next.repeated += 1;
          else next.added += 1;
        } catch (error: unknown) {
          next.failed = [...next.failed, { name: file.name, reason: error instanceof Error ? error.message : String(error) }];
        }
        next.finished += 1;
        setReport({ ...next });
        // Each one shows up as it lands rather than all at the end.
        onAdded();
      }

      setReport({ ...next, running: false });
    },
    [tripId, onAdded],
  );

  return { report, add, dismiss: () => setReport(null) };
}

/** What a finished batch came to, in one sentence. */
export function summarise(report: UploadReport): string {
  const parts: string[] = [];
  if (report.added > 0) parts.push(`${report.added} added`);
  if (report.repeated > 0) parts.push(`${report.repeated} already here`);
  if (report.failed.length > 0) parts.push(`${report.failed.length} could not be added`);
  return parts.join(", ");
}
