import { slab, type Part } from '../../shapes';

/** Five rows for each letter, drawn for the invented signs of the game. */
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: ['.##.', '#..#', '####', '#..#', '#..#'],
  B: ['###.', '#..#', '###.', '#..#', '###.'],
  D: ['###.', '#..#', '#..#', '#..#', '###.'],
  E: ['###', '#..', '##.', '#..', '###'],
  G: ['.###', '#...', '#.##', '#..#', '.###'],
  H: ['#..#', '#..#', '####', '#..#', '#..#'],
  I: ['#', '#', '#', '#', '#'],
  J: ['..##', '...#', '...#', '#..#', '.##.'],
  K: ['#..#', '#.#.', '##..', '#.#.', '#..#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  P: ['###.', '#..#', '###.', '#...', '#...'],
  R: ['###.', '#..#', '###.', '#.#.', '#..#'],
  S: ['.###', '#...', '.##.', '...#', '###.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#..#', '#..#', '#..#', '#..#', '.##.'],
  W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  ' ': ['..', '..', '..', '..', '..']
};
const ROWS = 5;

/** A word of flat blocks that looks along z, with its middle at the given place. */
export function word(text: string, height: number, color: string, [x, y, z]: readonly [number, number, number]): Part[] {
  const cell = height / ROWS;
  const glyphs = Array.from(text, letter => {
    const rows = LETTERS[letter];
    if (!rows) throw new Error(`There is no letter ${letter}`);
    return rows;
  });
  const wide = glyphs.reduce((sum, rows) => sum + rows[0]!.length + 1, -1) * cell;
  const parts: Part[] = [];
  let left = x - wide / 2;
  for (const rows of glyphs) {
    rows.forEach((row, i) => {
      for (const run of row.matchAll(/#+/g)) {
        const length = run[0].length * cell;
        parts.push({ shape: slab(length, cell * 1.02, 0.05), color, at: [left + run.index * cell + length / 2, y + (ROWS / 2 - i - 0.5) * cell, z] });
      }
    });
    left += (rows[0]!.length + 1) * cell;
  }
  return parts;
}
