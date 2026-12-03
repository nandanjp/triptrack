import { readPhotoFacts } from "../../../src/photos/exif.ts";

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

const DISPLAY_EDGE = 1600;
const THUMB_HEIGHT = 400;
/** Under the server's ceilings (1 MiB and 150 KiB), with room for it to be exact about them. */
const DISPLAY_BYTES = 1_000_000;
const THUMB_BYTES = 140_000;
const QUALITIES = [0.82, 0.72, 0.6, 0.5, 0.4];

/** EXIF sits at the front of a JPEG; a 24 MB file need not be searched to its end for it. */
const EXIF_WINDOW = 262_144;

const hex = (bytes: ArrayBuffer): string => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

/**
 * Draws `source` at a new size. A canvas asked to shrink a picture to a quarter
 * or less in one go skips pixels and the result shimmers, so it is halved until
 * the last step is a small one.
 */
function resized(source: CanvasImageSource, fromWidth: number, fromHeight: number, width: number, height: number): HTMLCanvasElement {
  let current = source;
  let w = fromWidth;
  let h = fromHeight;

  const draw = (toWidth: number, toHeight: number): HTMLCanvasElement => {
    const canvas = document.createElement("canvas");
    canvas.width = toWidth;
    canvas.height = toHeight;
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("This browser could not resize the photo.");
    // JPEG has no transparency; without this a cut-out PNG comes out on black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, toWidth, toHeight);
    context.imageSmoothingQuality = "high";
    context.drawImage(current, 0, 0, toWidth, toHeight);
    return canvas;
  };

  while (w / 2 >= width && h / 2 >= height) {
    w = Math.round(w / 2);
    h = Math.round(h / 2);
    current = draw(w, h);
  }
  return draw(width, height);
}

const encode = (canvas: HTMLCanvasElement, quality: number): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob === null ? reject(new Error("This browser could not save the photo.")) : resolve(blob)), "image/jpeg", quality);
  });

/** The best quality that fits. Real photographs fit at the first; noise and fine grain may not. */
async function jpegUnder(canvas: HTMLCanvasElement, limit: number): Promise<Blob> {
  let blob = await encode(canvas, QUALITIES[0] ?? 0.82);
  for (const quality of QUALITIES.slice(1)) {
    if (blob.size <= limit) break;
    blob = await encode(canvas, quality);
  }
  if (blob.size > limit) throw new Error("That photo would not shrink far enough to keep.");
  return blob;
}

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const bytes = await file.arrayBuffer();
  const sourceHash = hex(await crypto.subtle.digest("SHA-256", bytes));
  const facts = readPhotoFacts(bytes.slice(0, EXIF_WINDOW));

  let bitmap: ImageBitmap;
  try {
    // Turned the right way up from the EXIF orientation, which is the default.
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This browser cannot open that kind of image.");
  }

  try {
    const scale = Math.min(1, DISPLAY_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const display = resized(bitmap, bitmap.width, bitmap.height, width, height);

    const thumbScale = Math.min(1, THUMB_HEIGHT / height);
    const thumb = resized(display, width, height, Math.max(1, Math.round(width * thumbScale)), Math.max(1, Math.round(height * thumbScale)));

    return {
      display: await jpegUnder(display, DISPLAY_BYTES),
      thumb: await jpegUnder(thumb, THUMB_BYTES),
      width,
      height,
      sourceHash,
      takenAt: facts.takenAt ?? null,
      lat: facts.lat ?? null,
      lng: facts.lng ?? null,
    };
  } finally {
    // A 24 MP bitmap is about 100 MB; the next file should not wait for the collector.
    bitmap.close();
  }
}
