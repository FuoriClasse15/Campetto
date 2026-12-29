import { randomBytes } from "crypto";
import { count, desc, sql } from "drizzle-orm";
import { db } from "@/db";
import { players, matches } from "@/db/schema";

const DEFAULTS: [string, number][] = [
  ["Davide", 10],
  ["Gianluca", 9],
  ["Samuele", 9],
  ["Magazzù", 8],
  ["Davide Agostino", 8],
  ["Alessandro", 7],
  ["Daniele", 7],
  ["Andrea", 7],
  ["Paolino", 7],
  ["Seby", 7],
  ["Vincenzo", 7],
  ["Francesco", 7],
  ["GPP", 6.5],
  ["Nichol", 6],
  ["Antony", 5],
  ["Brinz", 4],
];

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
      // Crea le tabelle mancanti (vedi src/db/schema.ts).
      for (const table of [
        sql`CREATE TABLE IF NOT EXISTS players (id serial PRIMARY KEY, name text NOT NULL, photo text, photo_v bigint NOT NULL DEFAULT 0, skill real NOT NULL DEFAULT 6.5, guest boolean NOT NULL DEFAULT false, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now())`,
        sql`CREATE TABLE IF NOT EXISTS matches (id text PRIMARY KEY, starts_at timestamptz NOT NULL, location text NOT NULL DEFAULT 'Campo da calcetto', city text NOT NULL DEFAULT 'Saponara', status text NOT NULL DEFAULT 'open', score_a integer, score_b integer, created_at timestamptz NOT NULL DEFAULT now())`,
        sql`CREATE TABLE IF NOT EXISTS attendance (match_id text NOT NULL, player_id integer NOT NULL, status text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (match_id, player_id))`,
        sql`CREATE TABLE IF NOT EXISTS lineup (match_id text NOT NULL, player_id integer NOT NULL, team text NOT NULL, x real NOT NULL, y real NOT NULL, PRIMARY KEY (match_id, player_id))`,
        sql`CREATE TABLE IF NOT EXISTS picks (match_id text NOT NULL, owner_id integer NOT NULL, player_id integer NOT NULL, PRIMARY KEY (match_id, owner_id, player_id))`,
        sql`CREATE TABLE IF NOT EXISTS ratings (match_id text NOT NULL, player_id integer NOT NULL, rating real NOT NULL DEFAULT 6, goals integer NOT NULL DEFAULT 0, mvp boolean NOT NULL DEFAULT false, best_goal boolean NOT NULL DEFAULT false, missed_goal boolean NOT NULL DEFAULT false, missed_penalty boolean NOT NULL DEFAULT false, PRIMARY KEY (match_id, player_id))`,
      ]) await db.execute(table);
      await db.execute(sql`ALTER TABLE IF EXISTS ratings ADD COLUMN IF NOT EXISTS missed_penalty boolean NOT NULL DEFAULT false`);
      const [{ c }] = await db.select({ c: count() }).from(players);
      if (c === 0) {
        await db.insert(players).values(DEFAULTS.map(([name, skill]) => ({ name, skill })));
      }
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
