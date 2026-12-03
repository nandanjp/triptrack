/* Pinterest columns, from the kit's lib/justified: each picture at its own shape,
   dealt across the columns in order like cards, so the board reads left to right
   and a last row that is not full starts at the left. (Putting each in the
   shortest column packs tighter but drops the last one wherever there is room.)
   Fewer pictures than columns are centred. */
export function masonry<T>(
  items: T[],
  width: number,
  options: { aspect: (item: T) => number; columns: number; gap?: number },
): { places: { item: T; x: number; y: number; width: number; height: number }[]; height: number } {
  const { aspect, columns, gap = 22 } = options;
  if (width <= 0 || columns <= 0) return { places: [], height: 0 };
  const column = (width - gap * (columns - 1)) / columns;
  const heights = Array.from({ length: columns }, () => 0);
  const used = Math.min(columns, items.length);
  const inset = (width - (used * column + gap * (used - 1))) / 2;
  const places = items.map((item, index) => {
    const at = index % columns;
    const height = column / aspect(item);
    const y = heights[at]!;
    heights[at] = y + height + gap;
    return { item, x: inset + at * (column + gap), y, width: column, height };
  });
  return { places, height: Math.max(0, Math.max(...heights) - gap) };
}
