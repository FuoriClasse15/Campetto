import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { players, settings } from "@/db/schema";

const adminPin = () => process.env.ADMIN_PIN || "1234";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

let secret: Promise<string> | null = null;
/** Chiave casuale salvata nel database: serve a firmare i token. */
function getSecret() {
  secret ??= (async () => {
    await db.insert(settings).values({ key: "session_secret", value: randomBytes(32).toString("hex") }).onConflictDoNothing();
    const [row] = await db.select().from(settings).where(eq(settings.key, "session_secret"));
    return row.value;
  })().catch((e) => {
    secret = null;
    throw e;
  });
  return secret;
}
const sign = async (text: string) => createHmac("sha256", await getSecret()).update(text).digest("hex");

export const adminToken = () => sign("admin:" + adminPin());

export const checkAdminPin = (input: string) => same(String(input), adminPin());

export async function isAdminReq(req: Request): Promise<boolean> {
  const t = req.headers.get("x-admin-token");
  return !!t && same(t, await adminToken());
}

export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pin, salt, 32).toString("hex")}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  return same(scryptSync(pin, salt, 32).toString("hex"), hash);
}

/** Il token vale finché il PIN del giocatore non viene cambiato o azzerato. */
export const playerToken = async (id: number, pinHash: string) => `${id}.${await sign(`player:${id}:${pinHash}`)}`;

export async function playerFromReq(req: Request): Promise<{ id: number; name: string } | null> {
  const t = req.headers.get("x-player-token") ?? "";
  const id = Number(t.split(".")[0]);
  if (!Number.isInteger(id) || id <= 0) return null;
  const [p] = await db.select().from(players).where(and(eq(players.id, id), eq(players.active, true)));
  if (!p?.pinHash || !same(t, await playerToken(p.id, p.pinHash))) return null;
  return { id: p.id, name: p.name };
}
