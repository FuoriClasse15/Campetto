import {
  pgTable,
  serial,
  text,
  real,
  boolean,
  integer,
  bigint,
  timestamp,
  primaryKey,
} from "drizzle-orm/pg-core";

export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  photo: text("photo"),
  photoV: bigint("photo_v", { mode: "number" }).notNull().default(0),
  // Hidden technical score: never exposed to non-admin clients.
  skill: real("skill").notNull().default(6),
    pinHash: text("pin_hash"),
    pinFails: integer("pin_fails").notNull().default(0),
    pinLockedUntil: timestamp("pin_locked_until", { withTimezone: true }),
  card: text("card"),
  price: integer("price"),
  guest: boolean("guest").notNull().default(false),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const matches = pgTable("matches", {
  id: text("id").primaryKey(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  location: text("location").notNull().default("Campo da calcetto"),
  city: text("city").notNull().default("Saponara"),
  status: text("status").notNull().default("open"),
  scoreA: integer("score_a"),
  scoreB: integer("score_b"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const attendance = pgTable(
  "attendance",
  {
    matchId: text("match_id").notNull(),
    playerId: integer("player_id").notNull(),
    status: text("status").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.playerId] })],
);

export const lineup = pgTable(
  "lineup",
  {
    matchId: text("match_id").notNull(),
    playerId: integer("player_id").notNull(),
    team: text("team").notNull(),
    x: real("x").notNull(),
    y: real("y").notNull(),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.playerId] })],
);

export const picks = pgTable(
  "picks",
  {
    matchId: text("match_id").notNull(),
    ownerId: integer("owner_id").notNull(),
    playerId: integer("player_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.ownerId, t.playerId] })],
);

export const ratings = pgTable(
  "ratings",
  {
    matchId: text("match_id").notNull(),
    playerId: integer("player_id").notNull(),
    rating: real("rating").notNull().default(6),
    goals: integer("goals").notNull().default(0),
    mvp: boolean("mvp").notNull().default(false),
    bestGoal: boolean("best_goal").notNull().default(false),
    missedGoal: boolean("missed_goal").notNull().default(false),
    missedPenalty: boolean("missed_penalty").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.playerId] })],
);

export const pushSubs = pgTable("push_subs", {
  endpoint: text("endpoint").primaryKey(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  playerId: integer("player_id"),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
