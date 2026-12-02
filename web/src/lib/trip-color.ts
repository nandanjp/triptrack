import type { TagColor } from "@/ui/badge.tsx";

// Grey and brown are left out: a trip's colour is there to be told apart at a glance.
const VIVID: TagColor[] = ["orange", "yellow", "green", "blue", "purple", "pink", "red"];

/** The one colour a trip keeps wherever it is drawn: sidebar, list, cover. */
export function tripColor(id: string): TagColor {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return VIVID[Math.abs(hash) % VIVID.length]!;
}
