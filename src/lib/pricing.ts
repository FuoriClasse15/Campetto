// Fantasy price list, proportional to the hidden technical score.
const POINTS: [number, number][] = [
  [1, 2],
  [4, 3],
  [5, 4],
  [6, 5],
  [6.5, 6],
  [7, 7],
  [8, 9],
  [9, 11],
  [10, 12],
];

export function priceFor(skill: number): number {
  const s = Math.max(1, Math.min(10, skill));
  for (let i = 1; i < POINTS.length; i++) {
    const [x0, y0] = POINTS[i - 1];
    const [x1, y1] = POINTS[i];
    if (s <= x1) {
      const t = (s - x0) / (x1 - x0);
      return Math.round(y0 + t * (y1 - y0));
    }
  }
  return 12;
}
