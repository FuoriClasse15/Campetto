import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Il campo è sempre a Saponara (ME), 98047.
const PLACE = { name: "Saponara (ME)", latitude: 38.2, longitude: 15.433 };

type Forecast = {
  utc_offset_seconds: number;
  hourly: { time: string[]; temperature_2m: number[]; precipitation_probability: number[]; weathercode: number[]; windspeed_10m: number[] };
  daily: { time: string[]; weathercode: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: number[] };
};

export async function GET(req: Request) {
  const at = new Date(new URL(req.url).searchParams.get("at") || "");
  if (isNaN(at.getTime())) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const f = (await (
      await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${PLACE.latitude}&longitude=${PLACE.longitude}&hourly=temperature_2m,precipitation_probability,weathercode,windspeed_10m&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FRome&forecast_days=16`,
        { signal: AbortSignal.timeout(6000), next: { revalidate: 1800 } },
      )
    ).json()) as Forecast;

    // Da oggi fino alla prossima domenica (se oggi è domenica, fino a quella dopo).
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Rome" });
    const toSunday = 7 - new Date(`${today}T12:00:00Z`).getUTCDay();
    const first = Math.max(0, f.daily.time.indexOf(today));
    const days = f.daily.time.slice(first, first + toSunday + 1).map((date, k) => ({
      date,
      code: f.daily.weathercode[first + k],
      max: Math.round(f.daily.temperature_2m_max[first + k]),
      min: Math.round(f.daily.temperature_2m_min[first + k]),
      rain: f.daily.precipitation_probability_max[first + k],
    }));

    // Previsione all'ora della partita (se rientra nei 16 giorni).
    const local = new Date(at.getTime() + f.utc_offset_seconds * 1000).toISOString().slice(0, 13) + ":00";
    const i = f.hourly.time.indexOf(local);
    const match =
      i < 0
        ? null
        : {
            temp: Math.round(f.hourly.temperature_2m[i]),
            rain: f.hourly.precipitation_probability[i],
            code: f.hourly.weathercode[i],
            wind: Math.round(f.hourly.windspeed_10m[i]),
          };
    return NextResponse.json({ ok: true, place: PLACE.name, days, match });
  } catch {
    return NextResponse.json({ ok: false, error: "Meteo non disponibile" });
  }
}
