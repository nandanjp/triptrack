import { useCallback } from "react";
import type { Photo } from "../api.ts";
import { sendWithProgress } from "@/lib/files.ts";
import { preparePhoto } from "@/lib/photo-prep.ts";
import { FileUploader } from "@/ui/file-uploader.tsx";

/** Making the two small copies is the slow half on a camera file; sending them is quick. */
const PREPARED = 0.6;

/* The kit's four-step upload dialog, with this app's meaning of "upload": resize in
   the browser, send the two small copies (ADR-0018). One at a time on purpose. Each
   file is decoded whole to be resized, and several 24 MP pictures decoded at once is
   how a phone's tab runs out of memory. */
export function PhotoUploader({
  tripId,
  day,
  open,
  onOpenChange,
  dropped,
  onAdded,
}: {
  tripId: string;
  /** Set when adding from a day: the photos go on it whatever the camera's clock says. */
  day?: { id: string; label: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Files dropped on the page, to start the review step with. */
  dropped?: File[];
  /** Called as each photo lands, so the page fills in behind the dialog. */
  onAdded: () => void;
}) {
  const dayId = day?.id;

  const upload = useCallback(
    async (file: File, report: (progress: number) => void): Promise<string | void> => {
      const { display, thumb, ...facts } = await preparePhoto(file);
      report(PREPARED);

      const form = new FormData();
      form.set("facts", JSON.stringify({ ...facts, ...(dayId === undefined ? {} : { dayId }) }));
      form.set("display", display, "display.jpg");
      form.set("thumb", thumb, "thumb.jpg");

      const { status, body } = await sendWithProgress("POST", `/api/trips/${tripId}/photos`, form, (sent) =>
        report(PREPARED + sent * (1 - PREPARED)),
      );
      if (status >= 400) {
        throw new Error(
          typeof body === "object" && body !== null && "error" in body ? String((body as { error: unknown }).error) : `It could not be saved (${status})`,
        );
      }

      onAdded();
      // The same file chosen again is not a failure, but it is worth saying.
      return (body as Photo).duplicate === true ? "Already on this trip" : undefined;
    },
    [tripId, dayId, onAdded],
  );

  return (
    <FileUploader
      open={open}
      onOpenChange={onOpenChange}
      upload={upload}
      validate={(file) => (file.type.startsWith("image/") ? undefined : "Not a picture")}
      dropped={dropped}
      accept="image/*"
      noun="photo"
      parallel={1}
      hint={
        day === undefined
          ? "From a phone or a camera. Each goes to the day it was taken; only a small copy is kept."
          : `They go on ${day.label}, whatever the camera's clock says. Only a small copy is kept.`
      }
    />
  );
}
