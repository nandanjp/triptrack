import { SquarePlay } from "lucide-react";
import type { ReactNode } from "react";
import { videoEmbed } from "@/lib/embed.ts";
import { AddressField } from "./address-field.tsx";

/* A YouTube or Vimeo video in a document, played in place at the column's full
   width, with a caption slot under it. Until it has a link it asks for one, and
   refuses anything `videoEmbed` cannot play.

   The player is sandboxed: it may run, go full screen and open YouTube in a new
   tab, and nothing else on the page. */
export function VideoBlock({
  url,
  onLink,
  check,
  caption,
  title = "Video",
  className,
}: {
  /** The link as given, not the embed address. */
  url?: string;
  onLink?: (url: string) => void;
  /** The owner's own rule for a link, after this block's: why it is refused, or null. */
  check?: (url: string) => string | null;
  /** Under the video: usually an EditableText. */
  caption?: ReactNode;
  /** Read out for the player. */
  title?: string;
  className?: string;
}) {
  const embed = url ? videoEmbed(url) : null;
  if (embed === null)
    return onLink ? (
      <AddressField
        icon={<SquarePlay />}
        placeholder="Paste a YouTube or Vimeo link, then Enter"
        check={(link) => (videoEmbed(link) === null ? "That is not a YouTube or Vimeo link." : null) ?? check?.(link) ?? null}
        onCommit={onLink}
        className={className}
      />
    ) : null;
  return (
    <figure className={className}>
      <div className="aspect-video overflow-hidden rounded-surface bg-surface-sunken">
        <iframe
          src={embed}
          title={title}
          className="size-full"
          allow="fullscreen; picture-in-picture; encrypted-media"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
        />
      </div>
      {caption !== undefined && <figcaption className="mt-1.5 text-sm text-ink-secondary">{caption}</figcaption>}
    </figure>
  );
}
