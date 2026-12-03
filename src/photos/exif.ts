/**
 * When and where a JPEG was taken, read from its EXIF block. Runs in the
 * browser, on the original, before it is resized: the copies that get uploaded
 * carry no EXIF, so this is the only moment the two facts can be had
 * (ADR-0018). Imported by the SPA and exercised by the server's tests.
 *
 * Only the tags needed are read. Anything malformed yields nothing rather than
 * throwing: a photo with no readable time is still a photo.
 */
export type PhotoFacts = {
  /** `YYYY-MM-DDTHH:MM:SS`, the camera's own clock, with no time zone. */
  takenAt?: string;
  lat?: number;
  lng?: number;
};

const TAG_EXIF_IFD = 0x8769;
const TAG_GPS_IFD = 0x8825;
const TAG_DATE_TIME = 0x0132;
const TAG_DATE_TIME_ORIGINAL = 0x9003;
const TAG_GPS_LAT_REF = 1;
const TAG_GPS_LAT = 2;
const TAG_GPS_LNG_REF = 3;
const TAG_GPS_LNG = 4;

/** Where the TIFF block inside a JPEG's APP1 segment starts, or -1. */
function tiffStart(view: DataView): number {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return -1;

  let at = 2;
  while (at + 4 <= view.byteLength) {
    if (view.getUint8(at) !== 0xff) return -1;
    const marker = view.getUint8(at + 1);
    // Start of scan: the picture itself follows, and no metadata after it.
    if (marker === 0xda) return -1;
    const length = view.getUint16(at + 2);

    // APP1 beginning "Exif\0\0".
    if (marker === 0xe1 && at + 10 <= view.byteLength && view.getUint32(at + 4) === 0x45786966 && view.getUint16(at + 8) === 0) {
      return at + 10;
    }
    at += 2 + length;
  }
  return -1;
}

type Entry = { type: number; count: number; valueAt: number };

/** One directory of tags, keyed by tag number. Offsets are from the TIFF start. */
function readIfd(view: DataView, tiff: number, offset: number, little: boolean): Map<number, Entry> {
  const entries = new Map<number, Entry>();
  const at = tiff + offset;
  if (offset === 0 || at + 2 > view.byteLength) return entries;

  const count = view.getUint16(at, little);
  for (let i = 0; i < count; i += 1) {
    const entry = at + 2 + i * 12;
    if (entry + 12 > view.byteLength) break;
    entries.set(view.getUint16(entry, little), {
      type: view.getUint16(entry + 2, little),
      count: view.getUint32(entry + 4, little),
      valueAt: entry + 8,
    });
  }
  return entries;
}

const pointer = (view: DataView, entry: Entry | undefined, little: boolean): number =>
  entry === undefined ? 0 : view.getUint32(entry.valueAt, little);

function ascii(view: DataView, tiff: number, entry: Entry | undefined, little: boolean): string | undefined {
  if (entry === undefined || entry.type !== 2) return undefined;
  // Four bytes or fewer sit in the entry itself; longer values are pointed to.
  const at = entry.count <= 4 ? entry.valueAt : tiff + view.getUint32(entry.valueAt, little);
  if (at + entry.count > view.byteLength) return undefined;

  let text = "";
  for (let i = 0; i < entry.count; i += 1) {
    const code = view.getUint8(at + i);
    if (code === 0) break;
    text += String.fromCharCode(code);
  }
  return text;
}

/** Degrees, minutes and seconds as three fractions, folded into decimal degrees. */
function degrees(view: DataView, tiff: number, entry: Entry | undefined, little: boolean): number | undefined {
  if (entry === undefined || entry.type !== 5 || entry.count !== 3) return undefined;
  const at = tiff + view.getUint32(entry.valueAt, little);
  if (at + 24 > view.byteLength) return undefined;

  let total = 0;
  for (let i = 0; i < 3; i += 1) {
    const denominator = view.getUint32(at + i * 8 + 4, little);
    if (denominator === 0) return undefined;
    total += view.getUint32(at + i * 8, little) / denominator / 60 ** i;
  }
  return total;
}

/** `2026:12:28 09:30:00` as EXIF writes it, to `2026-12-28T09:30:00`. */
function isoLocal(text: string | undefined): string | undefined {
  const match = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(text ?? "");
  if (match === null) return undefined;
  const [, year, month, day, hour, minute, second] = match;
  // A camera whose clock was never set writes zeros, which is not a date.
  if (year === "0000" || month === "00" || day === "00") return undefined;
  return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
}

export function readPhotoFacts(bytes: ArrayBuffer): PhotoFacts {
  try {
    const view = new DataView(bytes);
    const tiff = tiffStart(view);
    if (tiff < 0 || tiff + 8 > view.byteLength) return {};

    const order = view.getUint16(tiff);
    if (order !== 0x4949 && order !== 0x4d4d) return {};
    const little = order === 0x4949;
    if (view.getUint16(tiff + 2, little) !== 42) return {};

    const root = readIfd(view, tiff, view.getUint32(tiff + 4, little), little);
    const exif = readIfd(view, tiff, pointer(view, root.get(TAG_EXIF_IFD), little), little);
    const gps = readIfd(view, tiff, pointer(view, root.get(TAG_GPS_IFD), little), little);

    const facts: PhotoFacts = {};

    // When the shutter fired, or failing that when the file was last written.
    const takenAt =
      isoLocal(ascii(view, tiff, exif.get(TAG_DATE_TIME_ORIGINAL), little)) ??
      isoLocal(ascii(view, tiff, root.get(TAG_DATE_TIME), little));
    if (takenAt !== undefined) facts.takenAt = takenAt;

    const lat = degrees(view, tiff, gps.get(TAG_GPS_LAT), little);
    const lng = degrees(view, tiff, gps.get(TAG_GPS_LNG), little);
    const latRef = ascii(view, tiff, gps.get(TAG_GPS_LAT_REF), little);
    const lngRef = ascii(view, tiff, gps.get(TAG_GPS_LNG_REF), little);

    // Both or neither, and 0,0 is a GPS with no fix rather than the Gulf of Guinea.
    if (lat !== undefined && lng !== undefined && lat <= 90 && lng <= 180 && !(lat === 0 && lng === 0)) {
      facts.lat = latRef === "S" ? -lat : lat;
      facts.lng = lngRef === "W" ? -lng : lng;
    }

    return facts;
  } catch {
    return {};
  }
}
