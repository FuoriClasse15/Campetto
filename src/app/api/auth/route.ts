import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { players } from "@/db/schema";
import { hashPin, playerToken, verifyPin } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { mode?: string; name?: unknown; pin?: unknown; photo?: unknown } | null;
  const name = String(b?.name ?? "").replace(/\s+/g, " ").trim();
  const pin = String(b?.pin ?? "");
  if (name.length < 2 || name.length > 50) return fail("Scrivi il tuo nome");
  if (!/^\d{4,8}$/.test(pin)) return fail("Il PIN deve avere da 4 a 8 cifre");
  const photo =
    typeof b?.photo === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(b.photo) && b.photo.length < 400_000 ? b.photo : null;

  const found = (await db.select().from(players)).find((p) => p.active && p.name.toLowerCase() === name.toLowerCase());

  if (b?.mode === "login") {
    if (!found?.pinHash) return fail("Nome non registrato: usa Registrati");
    if (found.pinLockedUntil && found.pinLockedUntil.getTime() > Date.now()) return fail("Troppi tentativi: riprova tra 15 minuti", 429);
    if (!verifyPin(pin, found.pinHash)) {
      const [{ fails }] = await db
        .update(players)
        .set({ pinFails: sql`${players.pinFails} + 1` })
        .where(eq(players.id, found.id))
        .returning({ fails: players.pinFails });
      if (fails >= 5)
        await db.update(players).set({ pinFails: 0, pinLockedUntil: new Date(Date.now() + 15 * 60_000) }).where(eq(players.id, found.id));
      return fail("PIN errato", 401);
    }
    await db.update(players).set({ pinFails: 0, pinLockedUntil: null }).where(eq(players.id, found.id));
    return NextResponse.json({ ok: true, token: await playerToken(found.id, found.pinHash) });
  }

  if (found?.pinHash) return fail("Questo nome è già registrato: usa Accedi, oppure scegline un altro");
  const pinHash = hashPin(pin);
  const set = { pinHash, pinFails: 0, pinLockedUntil: null, ...(photo ? { photo, photoV: Date.now() } : {}) };
  let id = found?.id;
  if (id) await db.update(players).set(set).where(eq(players.id, id));
  else [{ id }] = await db.insert(players).values({ name, skill: 6, ...set }).returning({ id: players.id });
  return NextResponse.json({ ok: true, token: await playerToken(id, pinHash) });
}
