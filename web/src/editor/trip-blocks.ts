import type { Block } from "../../../src/documents/model.ts";
import { type AnyBlock, type Block as KitBlock } from "@kujoforall/paper-ui/lib/document";

/*
 * The boundary between a trip's stored documents (src/documents/model.ts, ADR-0020)
 * and the kit's editor (ADR-0022). The two shapes are the same but for pictures:
 * stored, a picture is one of the trip's photos (`photoId`) or a web address
 * (`url`); in the kit it is what the browser loads (`src`) and the owner's own id
 * for an upload (`ref`). Nothing stored changes; the editor only ever sees its shape.
 */

type KitImage = Extract<KitBlock, { type: "image" }>;

/** Where the browser loads one of the trip's photos. */
export type PhotoSrc = (photoId: string) => string;

export function toKit(blocks: Block[], photoSrc: PhotoSrc): AnyBlock[] {
  return blocks.map((b): AnyBlock => {
    if (b.type === "image") {
      const { photoId, url, ...rest } = b;
      if (photoId !== undefined) return { ...rest, src: photoSrc(photoId), ref: photoId };
      return url === undefined ? rest : { ...rest, src: url };
    }
    return "children" in b ? { ...b, children: toKit(b.children, photoSrc) } : b;
  });
}

/**
 * Back to the stored shape. A picture with a `ref` is a trip photo, whatever its
 * `src`; one without is a web address. `aspect` is not stored: the server takes
 * only what it knows, and photos are drawn without it as they always were.
 *
 * A video or link card still waiting for its link is left out: the server takes
 * only web addresses, so saving one empty would refuse the whole document. It
 * stays on screen and is saved once it has a link.
 */
const waiting = (b: AnyBlock) => (b.type === "video" || b.type === "bookmark") && b.url === "";

export function fromKit(blocks: AnyBlock[]): Block[] {
  return blocks
    .filter((b) => !waiting(b))
    .map((b): Block => {
      if (b.type === "image") {
        const { src, ref, aspect: _aspect, ...rest } = b as KitImage;
        if (ref !== undefined) return { ...rest, photoId: ref };
        return src === undefined ? rest : { ...rest, url: src };
      }
      return ("children" in b && Array.isArray(b.children) ? { ...b, children: fromKit(b.children) } : b) as Block;
    });
}
