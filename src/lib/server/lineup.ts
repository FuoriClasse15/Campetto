import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { attendance, lineup, players } from "@/db/schema";
import { balanceTeams, formation, layoutTeam } from "@/lib/balance";

async function eligible(matchId: string) {
  const rows = await db
    .select({ id: players.id, name: players.name, skill: players.skill, status: attendance.status })
    .from(attendance)
    .innerJoin(players, eq(players.id, attendance.playerId))
    .where(and(eq(attendance.matchId, matchId), eq(players.active, true)));
  return rows.filter((r) => r.status === "present" || r.status === "maybe");
}

/** Full re-balance + re-layout. */
export async function shuffleLineup(matchId: string) {
  const el = await eligible(matchId);
  const { A, B } = balanceTeams(el.map((p) => ({ id: p.id, name: p.name, skill: p.skill })));
  const rows = [...layoutTeam(A, "A"), ...layoutTeam(B, "B")].map((r) => ({ ...r, matchId }));
  await db.delete(lineup).where(eq(lineup.matchId, matchId));
  if (rows.length) await db.insert(lineup).values(rows);
}

/** Keep the lineup aligned with attendance (present + maybe), minimally touching manual edits. */
export async function syncLineup(matchId: string) {
  const el = await eligible(matchId);
  const ids = new Set(el.map((p) => p.id));
  const cur = await db.select().from(lineup).where(eq(lineup.matchId, matchId));
  if (cur.length === 0) {
    if (el.length) await shuffleLineup(matchId);
    return;
  }
  const gone = cur.filter((r) => !ids.has(r.playerId)).map((r) => r.playerId);
  if (gone.length) {
    await db.delete(lineup).where(and(eq(lineup.matchId, matchId), inArray(lineup.playerId, gone)));
  }
  let rows = cur.filter((r) => ids.has(r.playerId));
  const have = new Set(rows.map((r) => r.playerId));
  const skillOf = new Map(el.map((p) => [p.id, p.skill]));
  const newcomers = el.filter((p) => !have.has(p.id));

  for (const p of newcomers) {
    const a = rows.filter((r) => r.team === "A");
    const b = rows.filter((r) => r.team === "B");
    let team: "A" | "B";
    if (a.length !== b.length) team = a.length < b.length ? "A" : "B";
    else {
      const sa = a.reduce((s, r) => s + (skillOf.get(r.playerId) ?? 6.5), 0);
      const sb = b.reduce((s, r) => s + (skillOf.get(r.playerId) ?? 6.5), 0);
      team = sa === sb ? (Math.random() < 0.5 ? "A" : "B") : sa < sb ? "A" : "B";
    }
    const mine = rows.filter((r) => r.team === team);
    const slots = formation(mine.length + 1, team);
    let bestSlot = slots[slots.length - 1];
    let bestD = -1;
    for (const s of slots) {
      const d = mine.length ? Math.min(...mine.map((r) => Math.hypot(r.x - s.x, (r.y - s.y) * 0.7))) : 99;
      if (d > bestD) {
        bestD = d;
        bestSlot = s;
      }
    }
    const row = { matchId, playerId: p.id, team, x: bestSlot.x, y: bestSlot.y };
    await db.insert(lineup).values(row);
    rows = [...rows, row];
  }

  const na = rows.filter((r) => r.team === "A").length;
  const nb = rows.length - na;
  if (Math.abs(na - nb) > 1) await shuffleLineup(matchId);
}
