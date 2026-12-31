import { NextResponse } from "next/server";
import { isAdminReq, playerFromReq } from "@/lib/server/auth";
import { buildState } from "@/lib/server/state";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const me = (await playerFromReq(req))?.id ?? null;
  const state = await buildState(id, await isAdminReq(req), me);
  if (!state) return NextResponse.json({ error: "Partita non trovata" }, { status: 404 });
  return NextResponse.json(state, { headers: { "Cache-Control": "no-store" } });
}
