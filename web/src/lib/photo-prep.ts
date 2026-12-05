import { readPhotoFacts } from "../../../src/photos/exif.ts";
import type { Photo } from "../api.ts";
import { sendWithProgress } from "@kujoforall/paper-ui/lib/files";
import { prepareImage } from "@kujoforall/paper-ui/lib/prepare-image";

/**
 * Turns a photo off a phone or a camera into what is actually uploaded: two
 * small JPEGs and a few facts read from the original (ADR-0018). The original
 * itself never leaves this function.
 */
export type PreparedPhoto = {
  display: Blob;
  thumb: Blob;
  width: number;
  height: number;
  sourceHash: string;
  takenAt: string | null;
  lat: number | null;
  lng: number | null;
};

/** EXIF sits at the front of a JPEG; a 24 MB file need not be searched to its end for it. */
const EXIF_WINDOW = 262_144;

/**
 * The two copies are the kit's prepareImage, at this app's sizes: a display copy at
 * most 1600px on its long edge and a thumbnail 400px tall, each under the server's
 * ceilings (1 MiB and 150 KiB) with room for it to be exact about them. The facts
 * (when and where it was taken) are read here, from the original's EXIF.
 */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const facts = readPhotoFacts(await file.slice(0, EXIF_WINDOW).arrayBuffer());
  const prepared = await prepareImage(file, {
    display: { edge: 1600, bytes: 1_000_000 },
    thumb: { height: 400, bytes: 140_000 },
    hash: true,
  });
  return {
    display: prepared.display,
    thumb: prepared.thumb,
    width: prepared.width,
    height: prepared.height,
    sourceHash: prepared.hash!,
    takenAt: facts.takenAt ?? null,
    lat: facts.lat ?? null,
    lng: facts.lng ?? null,
  };
}

/** Making the two small copies is the slow half on a camera file; sending them is quick. */
const PREPARED = 0.6;

/**
 * Prepares a picture and adds it to a trip, reporting progress from 0 to 1.
 * `dayId` places it on a day whatever its clock says; `gallery: false` keeps it
 * out of the trip's photos, for a picture that is there to illustrate something.
 */
export async function uploadPhoto(
  tripId: string,
  file: File,
  place: { dayId?: string; gallery?: false } = {},
  report: (progress: number) => void = () => {},
): Promise<Photo> {
  const { display, thumb, ...facts } = await preparePhoto(file);
  report(PREPARED);

  const form = new FormData();
  form.set("facts", JSON.stringify({ ...facts, ...place }));
  form.set("display", display, "display.jpg");
  form.set("thumb", thumb, "thumb.jpg");

  const { status, body } = await sendWithProgress("POST", `/api/trips/${tripId}/photos`, form, (sent) => report(PREPARED + sent * (1 - PREPARED)));
  if (status >= 400) {
    throw new Error(typeof body === "object" && body !== null && "error" in body ? String((body as { error: unknown }).error) : `It could not be saved (${status})`);
  }
  return body as Photo;
}
