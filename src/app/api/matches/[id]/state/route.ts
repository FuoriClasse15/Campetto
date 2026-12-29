import { NextResponse } from "next/server";
import { isAdminReq } from "@/lib/server/auth";
import { buildState } from "@/lib/server/state";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const meRaw = url.searchParams.get("me");
  const me = meRaw && /^\d+$/.test(meRaw) ? Number(meRaw) : null;
  const state = await buildState(id, isAdminReq(req), me);
  if (!state) return NextResponse.json({ error: "Partita non trovata" }, { status: 404 });
  return NextResponse.json(state, { headers: { "Cache-Control": "no-store" } });
}
