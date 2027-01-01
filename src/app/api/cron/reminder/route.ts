import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attendance, matches, settings } from "@/db/schema";
import { sendPush } from "@/lib/server/push";

export const dynamic = "force-dynamic";

// Richiamata ogni 15 minuti: un'ora prima avvisa chi è ancora "In forse", una volta sola.
export async function POST(req: Request) {
  const [m] = await db.select().from(matches).orderBy(desc(matches.createdAt)).limit(1);
  if (!m || m.status !== "open") return NextResponse.json({ sent: 0 });
  const left = m.startsAt.getTime() - Date.now();
  if (left <= 0 || left > 60 * 60_000) return NextResponse.json({ sent: 0 });

  const maybe = await db
    .select({ id: attendance.playerId })
    .from(attendance)
    .where(and(eq(attendance.matchId, m.id), eq(attendance.status, "maybe")));
  const todo: number[] = [];
  for (const { id } of maybe) {
    const fresh = await db
      .insert(settings)
      .values({ key: `reminded_${m.id}_${m.startsAt.getTime()}_${id}`, value: "1" })
      .onConflictDoNothing()
      .returning();
    if (fresh.length) todo.push(id);
  }
  if (!todo.length) return NextResponse.json({ sent: 0 });

  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "localhost";
  const time = m.startsAt.toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
  const { sent } = await sendPush(
    { title: "⏰ Manca un'ora: ci sei?", body: `Sei ancora in forse per le ${time} – ${m.location}. Conferma adesso.`, url: `/partita/${m.id}` },
    `https://${host}`,
    { playerIds: todo },
  );
  return NextResponse.json({ sent });
}
