// Solo su Vercel: applica le modifiche al database (su Netlify ci pensa Netlify).
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!process.env.VERCEL) process.exit(0);
if (!url) {
  console.warn("Database non ancora collegato: collegalo e rifai il deploy.");
  process.exit(0);
}
const dir = new URL("../netlify/database/migrations/", import.meta.url);
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query("CREATE TABLE IF NOT EXISTS app_migrations (name text PRIMARY KEY)");
const done = new Set((await client.query("SELECT name FROM app_migrations")).rows.map((r) => r.name));
for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(file)) continue;
  await client.query("BEGIN");
  await client.query(readFileSync(new URL(file, dir), "utf8"));
  await client.query("INSERT INTO app_migrations (name) VALUES ($1)", [file]);
  await client.query("COMMIT");
  console.log("Applicata", file);
}
await client.end();
