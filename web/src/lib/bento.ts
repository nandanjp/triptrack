/* A bento: pictures packed into a grid of square-ish cells with no holes, so a
   day's photos read as one composed block rather than a list that ran out.

   Each picture asks for a span (wide ones two columns, tall ones two rows, a
   chosen one both). They are placed in order at the first free cell, shrinking
   to fit where the ask cannot be met. A grid packed that way can still leave
   gaps, so afterwards each gap is filled by growing a neighbour into it, which
   keeps every picture in the order it was placed. */

export type Tile<T> = { item: T; col: number; row: number; width: number; height: number };

export function bento<T>(
  items: T[],
  columns: number,
  ask: (item: T, index: number) => [number, number],
  /** Width over height of each picture, and of one cell, so a gap goes to the neighbour it crops least. */
  shape?: { aspect: (item: T) => number; cell: number },
): { tiles: Tile<T>[]; rows: number } {
  const grid: (number | null)[][] = [];
  const free = (r: number, c: number) => c >= 0 && c < columns && (grid[r]?.[c] ?? null) === null;
  const claim = (r: number, c: number, who: number) => {
    while (grid.length <= r) grid.push(Array.from({ length: columns }, () => null));
    grid[r]![c] = who;
  };
  const fits = (r: number, c: number, w: number, h: number) => {
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (!free(y, x)) return false;
    return true;
  };

  const tiles: Tile<T>[] = [];
  items.forEach((item, index) => {
    let [w, h] = ask(item, index);
    w = Math.min(Math.max(w, 1), columns);
    h = Math.max(h, 1);
    let at = 0;
    while (!free(Math.floor(at / columns), at % columns)) at++;
    const row = Math.floor(at / columns);
    const col = at % columns;
    // The first free cell is free, so one of these always fits.
    const size = ([[w, h], [1, h], [w, 1], [1, 1]] as const).find(([sw, sh]) => fits(row, col, sw, sh))!;
    [w, h] = size;
    for (let y = row; y < row + h; y++) for (let x = col; x < col + w; x++) claim(y, x, index);
    tiles.push({ item, col, row, width: w, height: h });
  });

  const rows = grid.length;
  const owner = (r: number, c: number) => (r >= 0 && r < rows && c >= 0 && c < columns ? (grid[r]![c] ?? null) : null);
  const column = (t: Tile<T>, c: number) => Array.from({ length: t.height }, (_, k) => t.row + k).every((r) => owner(r, c) === null);
  const line = (t: Tile<T>, r: number) => Array.from({ length: t.width }, (_, k) => t.col + k).every((c) => owner(r, c) === null);
  const take = (t: Tile<T>, index: number) => {
    for (let y = t.row; y < t.row + t.height; y++) for (let x = t.col; x < t.col + t.width; x++) grid[y]![x] = index;
  };

  // Each gap is filled by growing a neighbour whose whole edge borders it.
  // Of those that can, the one whose new shape is nearest its picture's grows,
  // so a portrait grows down and a landscape across.
  const misfit = (t: Tile<T>, w: number, h: number) => (shape === undefined ? 0 : Math.abs(Math.log(((w / h) * shape.cell) / shape.aspect(t.item))));
  for (let changed = true; changed; ) {
    changed = false;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        if (owner(r, c) !== null) continue;
        const growths: { who: number; w: number; h: number; apply: (t: Tile<T>) => void }[] = [];
        const left = owner(r, c - 1);
        if (left !== null && tiles[left]!.col + tiles[left]!.width === c && column(tiles[left]!, c)) growths.push({ who: left, w: 1, h: 0, apply: (t) => t.width++ });
        const right = owner(r, c + 1);
        if (right !== null && tiles[right]!.col === c + 1 && column(tiles[right]!, c)) growths.push({ who: right, w: 1, h: 0, apply: (t) => (t.col--, t.width++) });
        const above = owner(r - 1, c);
        if (above !== null && tiles[above]!.row + tiles[above]!.height === r && line(tiles[above]!, r)) growths.push({ who: above, w: 0, h: 1, apply: (t) => t.height++ });
        const below = owner(r + 1, c);
        if (below !== null && tiles[below]!.row === r + 1 && line(tiles[below]!, r)) growths.push({ who: below, w: 0, h: 1, apply: (t) => (t.row--, t.height++) });
        if (growths.length === 0) continue;
        const best = growths.reduce((a, b) => {
          const ta = tiles[a.who]!;
          const tb = tiles[b.who]!;
          return misfit(tb, tb.width + b.w, tb.height + b.h) < misfit(ta, ta.width + a.w, ta.height + a.h) ? b : a;
        });
        const tile = tiles[best.who]!;
        best.apply(tile);
        take(tile, best.who);
        changed = true;
      }
    }
  }

  return { tiles, rows };
}
