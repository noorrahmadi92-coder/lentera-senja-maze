// levels.js — the five dusk groves: size, loops, sentries, oil pressure and par time.
// Later levels are bigger, loopier (more route choices), drain oil faster and add
// shadow sentries, so difficulty grows for reasons the player can feel.

export const LEVELS = [
  { n: 1, name: 'Rumpun Pertama',    cols: 15, rows: 11, braid: 0.08, sentries: 0, oilDrain: 0.70, par: 60 },
  { n: 2, name: 'Jalan Kunang-Kunang', cols: 19, rows: 13, braid: 0.10, sentries: 0, oilDrain: 0.85, par: 80 },
  { n: 3, name: 'Bayang Bambu',      cols: 23, rows: 15, braid: 0.12, sentries: 1, oilDrain: 1.00, par: 105 },
  { n: 4, name: 'Lorong Senja',      cols: 27, rows: 17, braid: 0.14, sentries: 2, oilDrain: 1.15, par: 140 },
  { n: 5, name: 'Gerbang Terakhir',  cols: 31, rows: 21, braid: 0.16, sentries: 3, oilDrain: 1.30, par: 180 },
];

export const SHARDS_NEEDED = 3;
export const CATCH_PENALTY_SECONDS = 15;

// A stable default seed per level, so a level is learnable; "Labirin Baru" rerolls it.
export function defaultSeed(levelIndex) {
  return 12012 + levelIndex * 977;
}
