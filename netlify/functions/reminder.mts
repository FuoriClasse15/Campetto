// Controlla ogni 15 minuti, solo nel pomeriggio e sera (orari UTC), per non consumare crediti di notte.
export default async () => {
  await fetch(`${process.env.URL}/api/cron/reminder`, { method: "POST" });
};

export const config = { schedule: "*/15 14-21 * * *" };
