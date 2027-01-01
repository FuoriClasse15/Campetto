import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { attendance, lineup, matches, picks, players, ratings } from "@/db/schema";
import { BUDGET, PICK_COUNT, type Action, type ActResult } from "@/lib/types";
import { priceFor } from "@/lib/pricing";
import { isAdminReq, playerFromReq } from "@/lib/server/auth";
import { FIELDS } from "@/lib/fields";
import { MAX_PRICE, cleanCard } from "@/lib/card";
import { currentMatchId, ensureSeed, newMatchId } from "@/lib/server/seed";
import { shuffleLineup, syncLineup } from "@/lib/server/lineup";
import { notifyAll } from "@/lib/server/push";

export const dynamic = "force-dynamic";

const ADMIN_ONLY = new Set([
  "addPlayer",
  "updatePlayer",
  "removePlayer",
  "saveCard",
  "shuffle",
  "lineupMove",
  "lineupSwap",
  "saveResults",
  "reopen",
]);

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const cleanName = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const validPhoto = (p: unknown): p is string =>
  typeof p === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(p) && p.length < 400_000;

function reply(body: ActResult, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
const fail = (error: string, status = 400) => reply({ ok: false, error }, status);

async function announce(req: Request, id: string, when: Date, location: string, title: string) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "localhost";
  const fmt = (o: Intl.DateTimeFormatOptions) => when.toLocaleString("it-IT", { timeZone: "Europe/Rome", ...o });
  const body = `${fmt({ weekday: "long", day: "numeric", month: "long" })} ore ${fmt({ hour: "2-digit", minute: "2-digit" })} – ${location}. Ci sei?`;
  try {
    return await notifyAll({ title, body, url: `/partita/${id}` }, `https://${host}`);
  } catch (e) {
    console.error("push", e);
    return 0;
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: matchId } = await ctx.params;
  const admin = await isAdminReq(req);
  let a: Action;
  try {
    a = (await req.json()) as Action;
  } catch {
    return fail("Richiesta non valida");
  }
  if (ADMIN_ONLY.has(a.type) && !admin) return fail("Serve la modalità Admin", 403);

  const user = await playerFromReq(req);
  if (!admin && !user) return fail("Registrati o accedi per continuare", 401);
  // chi non è admin agisce solo per sé
  if (!admin && user) {
    const target = a.type === "setAttendance" || a.type === "setPhoto" ? a.playerId : a.type === "setPicks" ? a.ownerId : user.id;
    if (target !== user.id) return fail("Puoi modificare solo il tuo profilo", 403);
  }
  const who = user?.name ?? "L'organizzatore";

  await ensureSeed();
  const [match] = await db.select().from(matches).where(eq(matches.id, matchId));
  if (!match) return fail("Partita non trovata", 404);
  const isClosed = match.status === "closed";
  if (!admin && matchId !== (await currentMatchId())) return fail("Questa è una partita passata");

  switch (a.type) {
    case "setAttendance": {
      if (isClosed && !admin) return fail("La partita è terminata");
      const [p] = await db.select().from(players).where(eq(players.id, a.playerId));
      if (!p || !p.active) return fail("Giocatore non trovato");
      if (!["present", "maybe", "absent", "none"].includes(a.status)) return fail("Stato non valido");
      if (a.status === "none") {
        await db
          .delete(attendance)
          .where(and(eq(attendance.matchId, matchId), eq(attendance.playerId, a.playerId)));
      } else {
        await db
          .insert(attendance)
          .values({ matchId, playerId: a.playerId, status: a.status })
          .onConflictDoUpdate({
            target: [attendance.matchId, attendance.playerId],
            set: { status: a.status, updatedAt: new Date() },
          });
      }
      if (!isClosed) await syncLineup(matchId);
      return reply({ ok: true });
    }

    case "addPlayer": {
      if (isClosed && !admin) return fail("La partita è terminata");
      const name = cleanName(a.name);
      if (name.length < 2 || name.length > 50) return fail("Inserisci Nome e Cognome");
      const existing = (await db.select().from(players)).find(
        (p) => p.active && p.name.toLowerCase() === name.toLowerCase(),
      );
      if (existing) return fail("Esiste già un giocatore con questo nome: selezionalo dalla lista");
      const skill = typeof a.skill === "number" ? clamp(a.skill, 1, 10) : 6;
      const photo = validPhoto(a.photo) ? a.photo : null;
      const [created] = await db
        .insert(players)
        .values({ name, skill, guest: true, photo, photoV: photo ? Date.now() : 0 })
        .returning({ id: players.id });
      const status = ["present", "maybe", "absent"].includes(a.status) ? a.status : "present";
      await db.insert(attendance).values({ matchId, playerId: created.id, status });
      if (!isClosed) await syncLineup(matchId);
      return reply({ ok: true, playerId: created.id });
    }

    case "setPhoto": {
      if (a.photo !== null && !validPhoto(a.photo)) return fail("Foto non valida");
      await db
        .update(players)
        .set({ photo: a.photo, photoV: Date.now() })
        .where(eq(players.id, a.playerId));
      return reply({ ok: true });
    }

    case "updatePlayer": {
      const set: Partial<typeof players.$inferInsert> = {};
      if (a.name !== undefined) {
        const n = cleanName(a.name);
        if (n.length < 2) return fail("Nome non valido");
        set.name = n;
      }
      if (typeof a.skill === "number") set.skill = clamp(a.skill, 1, 10);
      if (a.resetPin) Object.assign(set, { pinHash: null, pinFails: 0, pinLockedUntil: null });
      if (Object.keys(set).length) await db.update(players).set(set).where(eq(players.id, a.playerId));
      return reply({ ok: true });
    }

    case "removePlayer": {
      await db.update(players).set({ active: false }).where(eq(players.id, a.playerId));
      await db
        .delete(attendance)
        .where(and(eq(attendance.matchId, matchId), eq(attendance.playerId, a.playerId)));
      if (!isClosed) {
        await db.delete(picks).where(and(eq(picks.matchId, matchId), eq(picks.ownerId, a.playerId)));
        await db.delete(picks).where(and(eq(picks.matchId, matchId), eq(picks.playerId, a.playerId)));
        await syncLineup(matchId);
      }
      return reply({ ok: true });
    }

    case "saveCard": {
      const card = cleanCard(a.stats, a.manual);
      if (!card) return fail("Valori non validi");
      const price = clamp(Math.round(Number(a.price) || 1), 1, MAX_PRICE);
      await db.update(players).set({ card: JSON.stringify(card), price }).where(eq(players.id, a.playerId));
      return reply({ ok: true });
    }

    case "shuffle": {
      if (isClosed) return fail("La partita è terminata");
      await shuffleLineup(matchId);
      return reply({ ok: true });
    }

    case "lineupMove": {
      const x = clamp(Number(a.x), 4, 96);
      const y = clamp(Number(a.y), 4, 96);
      await db
        .update(lineup)
        .set({ x, y, team: y < 50 ? "A" : "B" })
        .where(and(eq(lineup.matchId, matchId), eq(lineup.playerId, a.playerId)));
      return reply({ ok: true });
    }

    case "lineupSwap": {
      const rows = await db
        .select()
        .from(lineup)
        .where(and(eq(lineup.matchId, matchId), inArray(lineup.playerId, [a.a, a.b])));
      if (rows.length !== 2) return fail("Giocatori non in formazione");
      const [r1, r2] = rows;
      await db
        .update(lineup)
        .set({ x: r2.x, y: r2.y, team: r2.team })
        .where(and(eq(lineup.matchId, matchId), eq(lineup.playerId, r1.playerId)));
      await db
        .update(lineup)
        .set({ x: r1.x, y: r1.y, team: r1.team })
        .where(and(eq(lineup.matchId, matchId), eq(lineup.playerId, r2.playerId)));
      return reply({ ok: true });
    }

    case "setPicks": {
      const locked = isClosed || Date.now() >= match.startsAt.getTime();
      if (locked) return fail("Il mercato è chiuso");
      const ids = [...new Set(a.picks.map(Number))];
      if (ids.length !== PICK_COUNT) return fail(`Devi scegliere esattamente ${PICK_COUNT} giocatori`);
      const all = await db.select().from(players);
      const owner = all.find((p) => p.id === a.ownerId && p.active);
      if (!owner) return fail("Utente non valido");
      const chosen = ids.map((i) => all.find((p) => p.id === i && p.active));
      if (chosen.some((c) => !c)) return fail("Giocatore non valido");
      const cost = chosen.reduce((s, c) => s + (c!.price ?? priceFor(c!.skill)), 0);
      if (cost > BUDGET) return fail(`Budget superato (${cost}/${BUDGET})`);
      await db.delete(picks).where(and(eq(picks.matchId, matchId), eq(picks.ownerId, a.ownerId)));
      await db.insert(picks).values(ids.map((playerId) => ({ matchId, ownerId: a.ownerId, playerId })));
      return reply({ ok: true });
    }

    case "saveResults": {
      const rows = a.rows.map((r) => ({
        matchId,
        playerId: Number(r.playerId),
        rating: clamp(Number(r.rating), 1, 10),
        goals: clamp(Math.round(Number(r.goals) || 0), 0, 30),
        mvp: a.mvpId === r.playerId,
        bestGoal: a.bestGoalId === r.playerId,
        missedGoal: !!r.missedGoal,
        missedPenalty: !!r.missedPenalty,
      }));
      await db.delete(ratings).where(eq(ratings.matchId, matchId));
      if (rows.length) await db.insert(ratings).values(rows);
      await db
        .update(matches)
        .set({
          scoreA: clamp(Math.round(Number(a.scoreA) || 0), 0, 99),
          scoreB: clamp(Math.round(Number(a.scoreB) || 0), 0, 99),
          status: a.close ? "closed" : match.status,
        })
        .where(eq(matches.id, matchId));
      return reply({ ok: true });
    }

    case "reopen": {
      await db.update(matches).set({ status: "open" }).where(eq(matches.id, matchId));
      return reply({ ok: true });
    }

    case "updateMatch": {
      const d = new Date(a.startsAt);
      if (isNaN(d.getTime())) return fail("Data non valida");
      const location = FIELDS.find((x) => x === a.location);
      if (!location) return fail("Scegli un campo");
      if (!admin && (isClosed || d.getTime() < Date.now())) return fail("Scegli una data futura per una partita ancora aperta");
      await db
        .update(matches)
        .set({ startsAt: d, location, city: "Saponara" })
        .where(eq(matches.id, matchId));
      const changed = d.getTime() !== match.startsAt.getTime() || location !== match.location;
      const notified = changed && !isClosed ? await announce(req, matchId, d, location, `⚽ ${who} ha spostato la partita`) : 0;
      return reply({ ok: true, notified });
    }

    case "newMatch": {
      const d = new Date(a.startsAt);
      if (isNaN(d.getTime())) return fail("Data non valida");
      if (!admin && !isClosed && match.startsAt.getTime() > Date.now())
        return fail("C'è già una giornata in programma: modifica quella");
      const location = FIELDS.find((x) => x === a.location);
      if (!location) return fail("Scegli un campo");
      if (d.getTime() < Date.now()) return fail("Scegli una data futura");
      const id = newMatchId();
      await db.insert(matches).values({ id, startsAt: d, location, city: "Saponara" });
      const notified = await announce(req, id, d, location, `⚽ Nuova giornata, organizza ${who}`);
      return reply({ ok: true, id, notified });
    }

    default:
      return fail("Azione sconosciuta");
  }
}
