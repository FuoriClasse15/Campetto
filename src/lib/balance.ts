// Team balancing engine. Skill values are used ONLY here (server side).

export type BPlayer = { id: number; name: string; skill: number };

const norm = (s: string) => s.trim().toLowerCase();

// Soft constraints: these pairs should preferably be on opposite teams.
const SEPARATE_PAIRS: [string, string][] = [
  ["antony", "nichol"],
  ["davide", "gianluca"],
  ["andrea", "gpp"],
];

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function balanceTeams(players: BPlayer[]): { A: number[]; B: number[] } {
  const n = players.length;
  if (n === 0) return { A: [], B: [] };
  if (n === 1) return { A: [players[0].id], B: [] };

  const k = Math.floor(n / 2); // size of the smaller team (assigned to "S")
  const idxByName = new Map<string, number>();
  players.forEach((p, i) => idxByName.set(norm(p.name), i));
  const pairs: [number, number][] = [];
  for (const [a, b] of SEPARATE_PAIRS) {
    const ia = idxByName.get(a);
    const ib = idxByName.get(b);
    if (ia !== undefined && ib !== undefined) pairs.push([ia, ib]);
  }
  const total = players.reduce((s, p) => s + p.skill, 0);

  const cost = (mask: number, sum: number) => {
    const other = n - k;
    const mean1 = sum / k;
    const mean2 = (total - sum) / other;
    let c = Math.abs(mean1 - mean2) * 2 + Math.abs(sum - (total * k) / n) * 0.35;
    for (const [a, b] of pairs) {
      const sa = (mask >> a) & 1;
      const sb = (mask >> b) & 1;
      if (sa === sb) c += 1.6;
    }
    return c;
  };

  const cands: { mask: number; cost: number }[] = [];
  if (n <= 20) {
    const rec = (start: number, left: number, mask: number, sum: number) => {
      if (left === 0) {
        cands.push({ mask, cost: cost(mask, sum) });
        return;
      }
      for (let i = start; i <= n - left; i++) {
        rec(i + 1, left - 1, mask | (1 << i), sum + players[i].skill);
      }
    };
    rec(0, k, 0, 0);
  } else {
    // Too many combinations: random sampling (n > 20 is unusual for 5-a-side).
    for (let t = 0; t < 40000; t++) {
      const order = shuffle(players.map((_, i) => i)).slice(0, k);
      let mask = 0;
      let sum = 0;
      for (const i of order) {
        mask |= 1 << i;
        sum += players[i].skill;
      }
      cands.push({ mask, cost: cost(mask, sum) });
    }
  }

  cands.sort((a, b) => a.cost - b.cost);
  const best = cands[0].cost;
  // Variety: pick randomly among the near-optimal splits.
  const pool = cands.filter((c) => c.cost <= best + 0.7).slice(0, 60);
  const pick = pool[Math.floor(Math.random() * pool.length)];

  const small: number[] = [];
  const big: number[] = [];
  players.forEach((p, i) => (((pick.mask >> i) & 1 ? small : big).push(p.id)));
  return Math.random() < 0.5 ? { A: small, B: big } : { A: big, B: small };
}

/** Slots (x,y in %) for a team on the vertical pitch. Team A = top half, B = bottom half. GK first. */
export function formation(size: number, team: "A" | "B"): { x: number; y: number }[] {
  if (size <= 0) return [];
  const slots: { x: number; y: number }[] = [{ x: 50, y: 9 }];
  const rest = size - 1;
  if (rest > 0) {
    const rows = rest <= 2 ? 1 : rest <= 4 ? 2 : 3;
    const sizes: number[] = [];
    const base = Math.floor(rest / rows);
    let extra = rest - base * rows;
    for (let r = 0; r < rows; r++) {
      sizes.push(base + (extra > 0 ? 1 : 0));
      if (extra > 0) extra--;
    }
    sizes.forEach((m, r) => {
      const y = rows === 1 ? 30 : 21 + (r * 21) / (rows - 1);
      for (let j = 0; j < m; j++) {
        const x = m === 1 ? 50 : 20 + (j * 60) / (m - 1);
        slots.push({ x, y });
      }
    });
  }
  return slots.map((s) => ({ x: s.x, y: team === "A" ? s.y : 100 - s.y }));
}

export function layoutTeam(ids: number[], team: "A" | "B") {
  const slots = formation(ids.length, team);
  const order = shuffle(ids);
  return order.map((playerId, i) => ({ playerId, team, x: slots[i].x, y: slots[i].y }));
}
