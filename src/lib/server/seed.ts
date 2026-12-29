import { randomBytes } from "crypto";
import { count, desc } from "drizzle-orm";
import { db } from "@/db";
import { matches } from "@/db/schema";

export function newMatchId() {
  return randomBytes(5).toString("hex");
}

export function nextThursday21(): Date {
  const d = new Date();
  d.setHours(21, 0, 0, 0);
  const add = (4 - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + add);
  if (d.getTime() < Date.now()) d.setDate(d.getDate() + 7);
  return d;
}

let seeding: Promise<void> | null = null;

export function ensureSeed(): Promise<void> {
  if (!seeding) {
    seeding = (async () => {
      const [{ m }] = await db.select({ m: count() }).from(matches);
      if (m === 0) {
        await db.insert(matches).values({ id: newMatchId(), startsAt: nextThursday21() });
      }
    })().catch((e) => {
      seeding = null;
      throw e;
    });
  }
  return seeding;
}

export async function currentMatchId(): Promise<string> {
  await ensureSeed();
  const [m] = await db.select({ id: matches.id }).from(matches).orderBy(desc(matches.createdAt)).limit(1);
  return m.id;
}
