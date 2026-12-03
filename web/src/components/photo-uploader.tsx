import { useCallback } from "react";
import { Images } from "lucide-react";
import { uploadPhoto } from "@/lib/photo-prep.ts";
import { Button } from "@/ui/button.tsx";
import { FileUploader } from "@/ui/file-uploader.tsx";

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
  onChooseExisting,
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
  /** Offers the trip's own photos as well, for a photo that is already uploaded. */
  onChooseExisting?: () => void;
}) {
  const dayId = day?.id;

  const upload = useCallback(
    async (file: File, report: (progress: number) => void): Promise<string | void> => {
      const photo = await uploadPhoto(tripId, file, dayId === undefined ? {} : { dayId }, report);
      onAdded();
      // The same file chosen again is not a failure, but it is worth saying.
      return photo.duplicate === true ? "Already on this trip" : undefined;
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
      more={
        onChooseExisting && (
          <Button onClick={onChooseExisting}>
            <Images />
            From this trip
          </Button>
        )
      }
      hint={
        day === undefined
          ? "From a phone or a camera. Each goes to the day it was taken; only a small copy is kept."
          : `They go on ${day.label}, whatever the camera's clock says. Only a small copy is kept.`
      }
    />
  );
}
