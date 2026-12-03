import assert from "node:assert/strict";
import { test } from "node:test";
import { bento } from "../web/src/lib/bento.ts";

/** Every cell of the rectangle covered exactly once. */
function assertTiled(tiles: { col: number; row: number; width: number; height: number }[], columns: number, rows: number) {
  const seen = new Map<string, number>();
  for (const t of tiles) {
    assert.ok(t.col >= 0 && t.col + t.width <= columns, "inside the columns");
    for (let r = t.row; r < t.row + t.height; r++) for (let c = t.col; c < t.col + t.width; c++) seen.set(`${r},${c}`, (seen.get(`${r},${c}`) ?? 0) + 1);
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) assert.equal(seen.get(`${r},${c}`), 1, `cell ${r},${c} covered once`);
}

test("a day of mixed shapes packs with no holes and no overlaps", () => {
  const asks: [number, number][] = [[2, 2], [1, 2], [1, 1], [1, 2], [2, 1]];
  const { tiles, rows } = bento(asks, 4, (a) => a);
  assertTiled(tiles, 4, rows);
  assert.deepEqual(tiles[0], { item: [2, 2], col: 0, row: 0, width: 2, height: 2 });
});

test("holes fill for every count and column count", () => {
  const shapes: [number, number][] = [[2, 1], [1, 2], [1, 1], [2, 2], [1, 1], [1, 2], [2, 1]];
  for (const columns of [2, 3, 4, 6]) {
    for (let n = 1; n <= 20; n++) {
      const items = Array.from({ length: n }, (_, i) => shapes[(i * 5) % shapes.length]!);
      const { tiles, rows } = bento(items, columns, (a, i) => (i === 0 && n >= 4 ? [2, 2] : a));
      assert.equal(tiles.length, n);
      assertTiled(tiles, columns, rows);
    }
  }
});

test("an ask wider than the grid is narrowed to it", () => {
  const { tiles } = bento([0], 2, () => [4, 1]);
  assert.equal(tiles[0]!.width, 2);
});
