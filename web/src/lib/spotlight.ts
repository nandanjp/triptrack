/* Ranking for the Spotlight: what was typed against a list of places to go.

   Every word typed has to be found somewhere in an entry — its label, or the
   quieter words around it (its hint, its group, keywords) — so "korea money" finds
   the Money page of the Korea trip. A word found in the label counts for more,
   and more again at the start of the label or of one of its words; a word whose
   letters only appear in order ("gwngjng") still counts, for the label alone. */

export type SpotlightEntry = {
  key: string;
  label: string;
  /** Shown after the label, and searched: where the page lives, what it is. */
  hint?: string;
  /** Heads a run of entries while nothing is typed; searched too. */
  group?: string;
  /** Searched but never shown: other names for the same page. */
  keywords?: string[];
};

export type Ranked<T> = { item: T; score: number; hits: number[] };

const wordStart = (text: string, at: number) => at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1]!);

/** The positions of `word`'s letters, in order, in `text`, or null. */
function inOrder(text: string, word: string): number[] | null {
  const hits: number[] = [];
  let from = 0;
  for (const ch of word) {
    const at = text.indexOf(ch, from);
    if (at < 0) return null;
    hits.push(at);
    from = at + 1;
  }
  return hits;
}

function scoreWord(label: string, rest: string, word: string): { score: number; hits: number[] } | null {
  const at = label.indexOf(word);
  if (at >= 0) {
    const hits = Array.from({ length: word.length }, (_, k) => at + k);
    return { score: at === 0 ? 100 : wordStart(label, at) ? 80 : 50, hits };
  }
  const elsewhere = rest.indexOf(word);
  if (elsewhere >= 0) return { score: wordStart(rest, elsewhere) ? 30 : 15, hits: [] };
  const scattered = word.length > 1 ? inOrder(label, word) : null;
  return scattered === null ? null : { score: 20, hits: scattered };
}

/**
 * The entries that match `query`, best first, each with the label positions to
 * highlight. Nothing typed keeps every entry in the order given; equal scores
 * keep that order too, so the owner's ordering breaks ties.
 */
export function rankEntries<T extends SpotlightEntry>(entries: T[], query: string): Ranked<T>[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries.map((item) => ({ item, score: 0, hits: [] }));

  const ranked: Ranked<T>[] = [];
  for (const item of entries) {
    const label = item.label.toLowerCase();
    const rest = [item.hint, item.group, ...(item.keywords ?? [])].filter(Boolean).join(" · ").toLowerCase();
    let score = 0;
    const hits = new Set<number>();
    let matched = true;
    for (const word of words) {
      const found = scoreWord(label, rest, word);
      if (found === null) {
        matched = false;
        break;
      }
      score += found.score;
      for (const h of found.hits) hits.add(h);
    }
    // A short label that matches is a closer match than a long one.
    if (matched) ranked.push({ item, score: score - label.length / 100, hits: [...hits].sort((a, b) => a - b) });
  }
  return ranked.sort((a, b) => b.score - a.score);
}
