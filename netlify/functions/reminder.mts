// Funzione programmata di Netlify: controlla se c'è da ricordare la partita a chi è "In forse".
export default async () => {
  await fetch(`${process.env.URL}/api/cron/reminder`, { method: "POST" });
};

export const config = { schedule: "*/10 * * * *" };
