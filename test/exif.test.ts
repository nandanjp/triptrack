import { test } from "node:test";
import assert from "node:assert/strict";
import { readPhotoFacts } from "../src/photos/exif.ts";

/** A JPEG that is nothing but an EXIF block: a capture time and, optionally, a position. */
function jpegWith(options: { date?: string; gps?: { lat: [number, number, number]; latRef: string; lng: [number, number, number]; lngRef: string } }): ArrayBuffer {
  const tiff = new DataView(new ArrayBuffer(178));
  const text = (at: number, value: string) => [...value].forEach((ch, i) => tiff.setUint8(at + i, ch.charCodeAt(0)));
  const entry = (at: number, tag: number, type: number, count: number, value: number) => {
    tiff.setUint16(at, tag);
    tiff.setUint16(at + 2, type);
    tiff.setUint32(at + 4, count);
    tiff.setUint32(at + 8, value);
  };

  text(0, "MM");
  tiff.setUint16(2, 42);
  tiff.setUint32(4, 8);

  // IFD0 at 8: pointers to the EXIF directory at 38 and the GPS one at 76.
  tiff.setUint16(8, 2);
  entry(10, 0x8769, 4, 1, 38);
  entry(22, 0x8825, 4, 1, options.gps === undefined ? 0 : 76);

  tiff.setUint16(38, 1);
  entry(40, 0x9003, 2, 20, 56);
  text(56, options.date ?? "");

  if (options.gps !== undefined) {
    tiff.setUint16(76, 4);
    entry(78, 1, 2, 2, options.gps.latRef.charCodeAt(0) << 24);
    entry(90, 2, 5, 3, 130);
    entry(102, 3, 2, 2, options.gps.lngRef.charCodeAt(0) << 24);
    entry(114, 4, 5, 3, 154);
    options.gps.lat.forEach((part, i) => {
      tiff.setUint32(130 + i * 8, Math.round(part * 100));
      tiff.setUint32(134 + i * 8, 100);
    });
    options.gps.lng.forEach((part, i) => {
      tiff.setUint32(154 + i * 8, Math.round(part * 100));
      tiff.setUint32(158 + i * 8, 100);
    });
  }

  const jpeg = new Uint8Array(2 + 4 + 6 + 178 + 2);
  jpeg.set([0xff, 0xd8, 0xff, 0xe1, 0, 0, 0x45, 0x78, 0x69, 0x66, 0, 0]);
  new DataView(jpeg.buffer).setUint16(4, 2 + 6 + 178);
  jpeg.set(new Uint8Array(tiff.buffer), 12);
  jpeg.set([0xff, 0xda], 190);
  return jpeg.buffer;
}

test("the capture time comes out as a local date and time with no zone", () => {
  assert.deepEqual(readPhotoFacts(jpegWith({ date: "2026:12:28 09:30:15" })), { takenAt: "2026-12-28T09:30:15" });
});

test("a position is read with its hemisphere, south and west negative", () => {
  const seoul = readPhotoFacts(jpegWith({ date: "2026:12:28 09:30:15", gps: { lat: [37, 33, 36], latRef: "N", lng: [126, 58, 48], lngRef: "E" } }));
  assert.ok(Math.abs((seoul.lat ?? 0) - 37.56) < 1e-9);
  assert.ok(Math.abs((seoul.lng ?? 0) - 126.98) < 1e-9);

  const rio = readPhotoFacts(jpegWith({ date: "2026:12:28 09:30:15", gps: { lat: [22, 54, 0], latRef: "S", lng: [43, 12, 0], lngRef: "W" } }));
  assert.ok(Math.abs((rio.lat ?? 0) + 22.9) < 1e-9);
  assert.ok(Math.abs((rio.lng ?? 0) + 43.2) < 1e-9);
});

test("a clock that was never set, and a GPS with no fix, count as nothing", () => {
  assert.deepEqual(readPhotoFacts(jpegWith({ date: "0000:00:00 00:00:00", gps: { lat: [0, 0, 0], latRef: "N", lng: [0, 0, 0], lngRef: "E" } })), {});
});

test("anything that is not a JPEG with EXIF yields nothing rather than throwing", () => {
  assert.deepEqual(readPhotoFacts(new ArrayBuffer(0)), {});
  assert.deepEqual(readPhotoFacts(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]).buffer), {});
  assert.deepEqual(readPhotoFacts(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]).buffer), {});

  // Cut off mid-block: every read past the end has to be refused, not thrown.
  const whole = jpegWith({ date: "2026:12:28 09:30:15" });
  for (const length of [13, 20, 40, 60, 70]) assert.deepEqual(readPhotoFacts(whole.slice(0, length)), {});
});
