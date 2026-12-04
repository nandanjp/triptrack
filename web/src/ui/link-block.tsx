import { ExternalLink, Globe } from "lucide-react";
import { hostOf, isWebUrl } from "@/lib/embed.ts";
import { cn } from "@/lib/utils.ts";
import { AddressField } from "./address-field.tsx";

/* A web page in a document, as a card: a name for it, which can be typed over and
   falls back to its site, and the address under it. Nothing is fetched from the
   page. Until it has an address it asks for one. */
export function LinkBlock({
  url,
  title = "",
  onTitleChange,
  onTitleEnter,
  onLink,
  check,
  className,
}: {
  url?: string;
  title?: string;
  /** Called on every keystroke; debounce saving in the owner. */
  onTitleChange?: (title: string) => void;
  /** Enter in the name: in a document, the writing goes on below the card. */
  onTitleEnter?: () => void;
  onLink?: (url: string) => void;
  /** The owner's own rule for a link, after this block's: why it is refused, or null. */
  check?: (url: string) => string | null;
  className?: string;
}) {
  if (!url || !isWebUrl(url))
    return onLink ? (
      <AddressField
        icon={<Globe />}
        placeholder="Paste a link to a web page, then Enter"
        check={(link) => (isWebUrl(link) ? null : "That needs to be a web address, starting http:// or https://.") ?? check?.(link) ?? null}
        onCommit={onLink}
        className={className}
      />
    ) : null;
  const site = hostOf(url);
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-surface px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--hairline)] transition-colors duration-100 hover:bg-tint-hover",
        className,
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-accent-tint text-accent-text">
        <Globe className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        {onTitleChange ? (
          <input
            defaultValue={title}
            placeholder={site}
            aria-label="Name of the link"
            onChange={(e) => onTitleChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || !onTitleEnter) return;
              e.preventDefault();
              onTitleEnter();
            }}
            className="w-full truncate bg-transparent font-medium text-ink outline-none placeholder:text-ink"
          />
        ) : (
          <p className="truncate font-medium text-ink">{title || site}</p>
        )}
        <p className="truncate text-sm text-ink-tertiary">{url}</p>
      </div>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open ${site}`}
        className="flex size-8 shrink-0 items-center justify-center rounded-control text-ink-secondary transition-colors hover:bg-tint-active hover:text-ink"
      >
        <ExternalLink className="size-4" />
      </a>
    </div>
  );
}
