// Carta del Fanta-Camp Nou: sei valori da 1 a 99, decisi dall'admin.
export const STATS = [
  { key: "vel", label: "VEL", name: "Velocità" },
  { key: "tir", label: "TIR", name: "Tiro" },
  { key: "pas", label: "PAS", name: "Passaggio" },
  { key: "dri", label: "DRI", name: "Dribbling" },
  { key: "dif", label: "DIF", name: "Difesa" },
  { key: "fis", label: "FIS", name: "Fisico" },
] as const;

export type Card = {
  stats: number[];
  /** Media scelta a mano; null = calcolata dai sei valori. */
  manual: number | null;
};

export const MAX_PRICE = 25;
const clamp99 = (n: unknown) => Math.max(1, Math.min(99, Math.round(Number(n) || 0)));

export const average = (stats: number[]) => Math.round(stats.reduce((s, v) => s + v, 0) / stats.length);
export const overallOf = (c: Card) => c.manual ?? average(c.stats);

export function cleanCard(stats: unknown, manual: unknown): Card | null {
  if (!Array.isArray(stats) || stats.length !== STATS.length) return null;
  return { stats: stats.map(clamp99), manual: manual == null ? null : clamp99(manual) };
}

export function parseCard(text: string | null): Card | null {
  if (!text) return null;
  try {
    const c = JSON.parse(text) as Card;
    return cleanCard(c.stats, c.manual);
  } catch {
    return null;
  }
}
