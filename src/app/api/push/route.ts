import { NextResponse } from "next/server";
import { db } from "@/db";
import { pushSubs } from "@/db/schema";
import { sendPush, validSub, vapid } from "@/lib/server/push";
import { playerFromReq } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ publicKey: (await vapid()).publicKey });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { sub?: unknown; test?: boolean } | null;
  if (!body || !validSub(body.sub)) return NextResponse.json({ ok: false }, { status: 400 });
  const { endpoint, keys } = body.sub;
  const playerId = (await playerFromReq(req))?.id ?? null;
  await db
    .insert(pushSubs)
    .values({ endpoint, p256dh: keys.p256dh, auth: keys.auth, playerId })
    .onConflictDoUpdate({ target: pushSubs.endpoint, set: { p256dh: keys.p256dh, auth: keys.auth, playerId } });
  if (!body.test) return NextResponse.json({ ok: true });
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "localhost";
  const result = await sendPush(
    { title: "✅ Notifiche attive", body: "Ti avviseremo per giorno, ora e campo della partita.", url: "/" },
    `https://${host}`,
    { endpoint },
  );
  return NextResponse.json({ ok: true, ...result });
}
