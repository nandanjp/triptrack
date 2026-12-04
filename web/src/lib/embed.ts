/* Addresses for things embedded in a document: what counts as a web address, and
   where a video link plays. Pure, so a server can check what a browser sends with
   the same rules. */

/** A web address. Anything else, `javascript:` above all, is refused. */
export function isWebUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

/** A link in text a reader may follow: a web or mail address. Never `javascript:` or `data:`. */
export function isSafeHref(value: string): boolean {
  return /^mailto:/i.test(value) || isWebUrl(value);
}

/** The site a link is on, for showing in place of a missing name. */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** "1h2m3s", "90s" or "90" as seconds. */
function seconds(t: string | null): number | null {
  const m = t?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  if (!m || !t) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

/**
 * Where a YouTube or Vimeo link plays, or null when it is not one. YouTube is
 * embedded from its privacy-enhanced domain, which sets no cookie until the video
 * is played, and Vimeo is asked not to track. A start time in a YouTube link
 * (`t=`) is kept.
 */
export function videoEmbed(url: string): string | null {
  if (!isWebUrl(url)) return null;
  const u = new URL(url);
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  if (host === "vimeo.com") {
    const id = u.pathname.match(/^\/(\d+)/)?.[1];
    return id === undefined ? null : `https://player.vimeo.com/video/${id}?dnt=1`;
  }
  const id =
    host === "youtu.be"
      ? u.pathname.slice(1)
      : host === "youtube.com"
        ? u.pathname === "/watch"
          ? u.searchParams.get("v")
          : (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ?? null)
        : null;
  if (!id || !/^[\w-]{6,}$/.test(id)) return null;
  const start = seconds(u.searchParams.get("t") ?? u.searchParams.get("start"));
  return `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ""}`;
}
