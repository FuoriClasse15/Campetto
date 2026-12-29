import { NextResponse } from "next/server";
import { db } from "@/db";
import { pushSubs } from "@/db/schema";
import { ensurePushTables, validSub, vapid } from "@/lib/server/push";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ publicKey: (await vapid()).publicKey });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { sub?: unknown; playerId?: number | null } | null;
  if (!body || !validSub(body.sub)) return NextResponse.json({ ok: false }, { status: 400 });
  await ensurePushTables();
  const { endpoint, keys } = body.sub;
  const playerId = Number.isInteger(body.playerId) ? (body.playerId as number) : null;
  await db
    .insert(pushSubs)
    .values({ endpoint, p256dh: keys.p256dh, auth: keys.auth, playerId })
    .onConflictDoUpdate({ target: pushSubs.endpoint, set: { p256dh: keys.p256dh, auth: keys.auth, playerId } });
  return NextResponse.json({ ok: true });
}
