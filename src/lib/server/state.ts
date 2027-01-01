import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attendance, lineup, matches, picks, players, ratings } from "@/db/schema";
import { priceFor } from "@/lib/pricing";
import { finalScore } from "@/lib/score";
import { parseCard } from "@/lib/card";
import type {
  AppState,
  AttStatus,
  HistoryItem,
  LeaderEntry,
  Standing,
} from "@/lib/types";
import { currentMatchId, ensureSeed } from "./seed";

type RatingDb = typeof ratings.$inferSelect;

export function fantaScore(r: RatingDb | undefined): number {
  return r ? finalScore(r) : 0;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function top(map: Map<number, number>, n = 3): LeaderEntry[] {
  return [...map.entries()]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([playerId, value]) => ({ playerId, value }));
}

export async function buildState(
  matchId: string,
  isAdmin: boolean,
  me: number | null,
): Promise<AppState | null> {
  await ensureSeed();
  const [m] = await db.select().from(matches).where(eq(matches.id, matchId));
  if (!m) return null;

  const [allPlayers, att, lin, allMatches, allPicks, allRatings, curId] = await Promise.all([
    db.select().from(players).orderBy(asc(players.id)),
    db.select().from(attendance).where(eq(attendance.matchId, matchId)),
    db.select().from(lineup).where(eq(lineup.matchId, matchId)),
    db.select().from(matches).orderBy(asc(matches.startsAt)),
    db.select().from(picks),
    db.select().from(ratings),
    currentMatchId(),
  ]);

  const closed = allMatches.filter((x) => x.status === "closed");

  // ratings index: matchId -> playerId -> row
  const rIdx = new Map<string, Map<number, RatingDb>>();
  for (const r of allRatings) {
    if (!rIdx.has(r.matchId)) rIdx.set(r.matchId, new Map());
    rIdx.get(r.matchId)!.set(r.playerId, r);
  }

  // Form (last 5 base ratings) + leaders
  const form = new Map<number, number[]>();
  const goals = new Map<number, number>();
  const mvps = new Map<number, number>();
  const bestGoals = new Map<number, number>();
  const flops = new Map<number, number>();
  for (const cm of closed) {
    const idx = rIdx.get(cm.id);
    if (!idx) continue;
    for (const [pid, r] of idx) {
      form.set(pid, [...(form.get(pid) ?? []), r.rating].slice(-5));
      goals.set(pid, (goals.get(pid) ?? 0) + r.goals);
      if (r.mvp) mvps.set(pid, (mvps.get(pid) ?? 0) + 1);
      if (r.bestGoal) bestGoals.set(pid, (bestGoals.get(pid) ?? 0) + 1);
      if (r.missedGoal || r.missedPenalty) flops.set(pid, (flops.get(pid) ?? 0) + Number(r.missedGoal) + Number(r.missedPenalty));
    }
  }

  // Fantasy standings
  const picksByMatch = new Map<string, Map<number, number[]>>();
  for (const p of allPicks) {
    if (!picksByMatch.has(p.matchId)) picksByMatch.set(p.matchId, new Map());
    const mm = picksByMatch.get(p.matchId)!;
    mm.set(p.ownerId, [...(mm.get(p.ownerId) ?? []), p.playerId]);
  }
  const st = new Map<number, Standing>();
  for (const cm of closed) {
    const owners = picksByMatch.get(cm.id);
    if (!owners) continue;
    const idx = rIdx.get(cm.id);
    for (const [ownerId, pids] of owners) {
      const pts = r1(pids.reduce((s, pid) => s + fantaScore(idx?.get(pid)), 0));
      const cur = st.get(ownerId) ?? { ownerId, total: 0, played: 0, last: null, history: [] };
      cur.total = r1(cur.total + pts);
      cur.played += 1;
      cur.last = pts;
      cur.history = [...cur.history, pts].slice(-6);
      st.set(ownerId, cur);
    }
  }
  const standings = [...st.values()].sort((a, b) => b.total - a.total || b.played - a.played);

  const locked = m.status === "closed" || Date.now() >= m.startsAt.getTime();
  const curPicks = picksByMatch.get(matchId) ?? new Map<number, number[]>();
  const ownerScores: Record<string, number> = {};
  if (m.status === "closed") {
    const idx = rIdx.get(matchId);
    for (const [ownerId, pids] of curPicks) {
      ownerScores[ownerId] = r1(pids.reduce((s, pid) => s + fantaScore(idx?.get(pid)), 0));
    }
  }
  const allMap: Record<string, number[]> = {};
  for (const [o, p] of curPicks) allMap[o] = p;

  // History (last 8 closed matches)
  const lineupAll = closed.length
    ? await db.select().from(lineup)
    : ([] as (typeof lineup.$inferSelect)[]);
  const history: HistoryItem[] = closed
    .slice(-8)
    .reverse()
    .map((cm) => {
      const idx = rIdx.get(cm.id);
      const mvp = idx ? [...idx.values()].find((r) => r.mvp) : undefined;
      const l = lineupAll.filter((x) => x.matchId === cm.id);
      return {
        id: cm.id,
        startsAt: cm.startsAt.toISOString(),
        location: cm.location,
        scoreA: cm.scoreA,
        scoreB: cm.scoreB,
        mvpId: mvp?.playerId ?? null,
        teamA: l.filter((x) => x.team === "A").map((x) => x.playerId),
        teamB: l.filter((x) => x.team === "B").map((x) => x.playerId),
      };
    });

  const attMap: Record<string, AttStatus> = {};
  for (const a of att) attMap[a.playerId] = a.status as AttStatus;

  const curRatings = rIdx.get(matchId);

  return {
    now: Date.now(),
    isCurrent: curId === matchId,
    match: {
      id: m.id,
      giornata: [...allMatches].sort((a, b) => +a.createdAt - +b.createdAt).findIndex((x) => x.id === m.id) + 1,
      startsAt: m.startsAt.toISOString(),
      location: m.location,
      city: m.city,
      status: m.status as "open" | "closed",
      scoreA: m.scoreA,
      scoreB: m.scoreB,
    },
    isAdmin,
    me,
    players: allPlayers.map((p) => ({
      id: p.id,
      name: p.name,
      guest: p.guest,
      active: p.active,
      photoV: p.photo ? p.photoV : 0,
      price: p.price ?? priceFor(p.skill),
      card: parseCard(p.card),
      form: form.get(p.id) ?? [],
      ...(isAdmin ? { skill: p.skill, registered: !!p.pinHash } : {}),
    })),
    attendance: attMap,
    lineup: lin.map((l) => ({ playerId: l.playerId, team: l.team as "A" | "B", x: l.x, y: l.y })),
    picks: {
      locked,
      submitted: [...curPicks.keys()],
      mine: me != null ? (curPicks.get(me) ?? []) : [],
      all: locked ? allMap : null,
      ownerScores,
    },
    ratings: curRatings
      ? [...curRatings.values()].map((r) => ({
          playerId: r.playerId,
          rating: r.rating,
          goals: r.goals,
          mvp: r.mvp,
          bestGoal: r.bestGoal,
          missedGoal: r.missedGoal,
          missedPenalty: r.missedPenalty,
        }))
      : [],
    standings,
    leaders: {
      scorers: top(goals),
      mvps: top(mvps),
      flops: top(flops),
      bestGoals: top(bestGoals),
    },
    history,
  };
}
