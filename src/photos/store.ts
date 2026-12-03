import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { photoDir } from "../config.ts";

/**
 * Photo bytes on the volume: `<trip>/<photo>/display.jpg` and `thumb.jpg`
 * (ADR-0018). Every id that reaches here came out of the database as a uuid,
 * so a path is never built from anything a request spelled.
 */
export type PhotoSize = "display" | "thumb";

const tripDir = (tripId: string) => join(photoDir(), tripId);
const photoPath = (tripId: string, photoId: string) => join(tripDir(tripId), photoId);

/**
 * Written under a temporary name and renamed into place, so a reader never
 * finds half a photo and a crash leaves a directory nothing points at rather
 * than a row pointing at nothing.
 */
export async function savePhoto(tripId: string, photoId: string, display: Uint8Array, thumb: Uint8Array): Promise<void> {
  const final = photoPath(tripId, photoId);
  const staging = `${final}.tmp`;

  await mkdir(staging, { recursive: true });
  await writeFile(join(staging, "display.jpg"), display);
  await writeFile(join(staging, "thumb.jpg"), thumb);
  await rename(staging, final);
}

export const readPhoto = (tripId: string, photoId: string, size: PhotoSize): Promise<Buffer> =>
  readFile(join(photoPath(tripId, photoId), `${size}.jpg`));

export const removePhoto = (tripId: string, photoId: string): Promise<void> =>
  rm(photoPath(tripId, photoId), { recursive: true, force: true });

/** Every photo a trip has, when the trip itself goes. */
export const removeTripPhotos = (tripId: string): Promise<void> => rm(tripDir(tripId), { recursive: true, force: true });
