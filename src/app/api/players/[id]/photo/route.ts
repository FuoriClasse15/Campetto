import { eq } from "drizzle-orm";
import { db } from "@/db";
import { players } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const pid = Number(id);
  if (!Number.isInteger(pid)) return new Response("Bad id", { status: 400 });
  const [p] = await db.select({ photo: players.photo }).from(players).where(eq(players.id, pid));
  if (!p?.photo) return new Response("Not found", { status: 404 });
  const m = /^data:(image\/[a-zA-Z+.-]+);base64,(.+)$/.exec(p.photo);
  if (!m) return new Response("Bad photo", { status: 500 });
  const buf = Buffer.from(m[2], "base64");
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": m[1],
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
