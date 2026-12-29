"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, Droplets, Wind, ChevronRight, Crown } from "lucide-react";
import { useApp } from "./ctx";
import { Avatar } from "./Avatar";
import { cap, fmtShort } from "@/lib/client/format";
import { pushSupported, subscribePush } from "@/lib/client/push";

export function Countdown({ iso, closed }: { iso: string; closed?: boolean }) {
  const { serverOffset } = useApp();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);
  const left = new Date(iso).getTime() - (now + serverOffset);
  if (closed) {
    return <div className="font-display text-xl text-gold">Partita terminata</div>;
  }
  if (left <= 0) {
    return (
      <div className="flex items-center gap-2 font-display text-xl text-neon">
        <span className="live-dot h-2.5 w-2.5 rounded-full bg-no" /> Fischio d&apos;inizio!
      </div>
    );
  }
  const d = Math.floor(left / 86400000);
  const h = Math.floor((left % 86400000) / 3600000);
  const m = Math.floor((left % 3600000) / 60000);
  const s = Math.floor((left % 60000) / 1000);
  const cells: [number, string][] = [
    [d, "giorni"],
    [h, "ore"],
    [m, "min"],
    [s, "sec"],
  ];
  return (
    <div className="flex gap-2">
      {cells.map(([v, l]) => (
        <div key={l} className="min-w-[52px] rounded-xl bg-black/35 px-2 py-1.5 text-center backdrop-blur">
          <div className="font-display text-2xl tabular-nums leading-none">{String(v).padStart(2, "0")}</div>
          <div className="mt-0.5 text-[9px] font-bold uppercase tracking-widest text-white/60">{l}</div>
        </div>
      ))}
    </div>
  );
}

function wx(code: number): [string, string] {
  if (code === 0) return ["☀️", "Sereno"];
  if (code <= 2) return ["⛅", "Parz. nuvoloso"];
  if (code === 3) return ["☁️", "Nuvoloso"];
  if (code === 45 || code === 48) return ["🌫️", "Nebbia"];
  if (code >= 51 && code <= 57) return ["🌦️", "Pioggerella"];
  if (code >= 61 && code <= 67) return ["🌧️", "Pioggia"];
  if (code >= 71 && code <= 77) return ["❄️", "Neve"];
  if (code >= 80 && code <= 82) return ["🌧️", "Rovesci"];
  if (code >= 95) return ["⛈️", "Temporale"];
  return ["🌤️", "Variabile"];
}

type Sky = { code: number; rain: number };
type W = {
  ok: boolean;
  error?: string;
  place?: string;
  days?: (Sky & { date: string; max: number; min: number })[];
  match?: (Sky & { temp: number; wind: number }) | null;
};

export function WeatherWidget() {
  const { state } = useApp();
  const { startsAt } = state.match;
  const [w, setW] = useState<W | null>(null);
  useEffect(() => {
    let cancel = false;
    fetch(`/api/weather?at=${encodeURIComponent(startsAt)}`)
      .then((r) => r.json())
      .then((j: W) => !cancel && setW(j))
      .catch(() => !cancel && setW({ ok: false, error: "Meteo non disponibile" }));
    return () => {
      cancel = true;
    };
  }, [startsAt]);

  const matchDay = new Date(startsAt).toLocaleDateString("en-CA", { timeZone: "Europe/Rome" });
  const m = w?.match;
  return (
    <div className="card col-span-2 p-3">
      <div className="text-[10px] font-black uppercase tracking-widest text-muted">Meteo · {w?.place ?? "Saponara (ME)"}</div>
      {!w && <div className="mt-2 h-20 animate-pulse rounded-lg bg-white/5" />}
      {w && !w.ok && <div className="mt-2 text-xs text-muted">{w.error ?? "Non disponibile"}</div>}
      {w?.ok && (
        <>
          <div className="mt-2 grid auto-cols-fr grid-flow-col gap-1">
            {w.days?.map((d) => (
              <div key={d.date} className={`rounded-xl border px-0.5 py-1.5 text-center ${d.date === matchDay ? "border-neon bg-neon/10" : "border-transparent bg-black/25"}`}>
                <div className="text-[10px] font-black uppercase text-muted">
                  {new Date(`${d.date}T12:00:00`).toLocaleDateString("it-IT", { weekday: "short" })}
                </div>
                <div className="text-xl" title={wx(d.code)[1]} aria-label={wx(d.code)[1]}>{wx(d.code)[0]}</div>
                <div className="text-xs font-black tabular-nums">{d.max}°</div>
                <div className="text-[10px] tabular-nums text-muted">{d.min}°</div>
                <div className="text-[9px] tabular-nums text-sky-300">{d.rain}%</div>
              </div>
            ))}
          </div>
          {m ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/75">
              <b>
                All&apos;ora della partita: {wx(m.code)[0]} {m.temp}°
              </b>
              <span className="flex items-center gap-1">
                <Droplets size={12} className="text-sky-300" /> {m.rain}%
              </span>
              <span className="flex items-center gap-1">
                <Wind size={12} className="text-sky-300" /> {m.wind} km/h
              </span>
            </div>
          ) : (
            <div className="mt-2 text-[11px] text-muted">Previsione per la partita non ancora disponibile.</div>
          )}
        </>
      )}
    </div>
  );
}

export function NotifyWidget() {
  const { me, toast } = useApp();
  const [status, setStatus] = useState<"loading" | "unsupported" | "off" | "denied" | "on">("loading");

  useEffect(() => {
    if (!pushSupported()) setStatus("unsupported");
    else if (Notification.permission === "denied") setStatus("denied");
    else if (Notification.permission === "granted")
      subscribePush(me).then(() => setStatus("on")).catch(() => setStatus("off"));
    else setStatus("off");
  }, [me]);

  const enable = async () => {
    try {
      if ((await Notification.requestPermission()) !== "granted") return setStatus("denied");
      await subscribePush(me);
      setStatus("on");
      toast("Notifiche attive: ti avvisiamo per la prossima giornata");
    } catch {
      toast("Non riesco ad attivare le notifiche, riprova", "err");
    }
  };

  return (
    <div className="card col-span-2 flex flex-col justify-between p-3">
      <div className="text-[10px] font-black uppercase tracking-widest text-muted">Notifiche</div>
      <div className="mt-1 flex items-center gap-2">
        {status === "on" ? <BellRing className="text-neon" size={26} /> : <Bell className="text-gold" size={26} />}
        <div className="text-[11px] leading-snug text-white/75">Sai subito giorno e ora della partita.</div>
      </div>
      {status === "on" && <div className="mt-2 text-[11px] font-bold text-neon">Notifiche attive ✓</div>}
      {status === "denied" && <div className="mt-2 text-[11px] text-muted">Bloccate: riattivale dalle impostazioni del browser</div>}
      {status === "unsupported" && (
        <div className="mt-2 text-[11px] text-muted">Apri il link in Chrome. Su iPhone: Safari, Condividi, Aggiungi a Home.</div>
      )}
      {status === "off" && (
        <button className="btn btn-neon mt-2 !py-1.5 text-[11px]" onClick={enable}>
          Attiva notifiche
        </button>
      )}
    </div>
  );
}

export function FormBar({ form, size = "md" }: { form: number[]; size?: "sm" | "md" }) {
  const h = size === "sm" ? 16 : 22;
  const slots = Array.from({ length: 5 }, (_, i) => form[form.length - 5 + i] ?? null);
  return (
    <div className="flex items-end gap-[3px]" title="Forma: ultime 5 partite" style={{ height: h }}>
      {slots.map((r, i) => (
        <div
          key={i}
          className="w-[5px] rounded-sm"
          style={{
            height: r == null ? 4 : Math.max(5, (r / 10) * h),
            background: r == null ? "#2a3a33" : r >= 7 ? "#2ee67a" : r >= 6 ? "#f5c542" : "#ff4d5e",
          }}
        />
      ))}
    </div>
  );
}

export function HistoryWidget() {
  const { state, byId } = useApp();
  const router = useRouter();
  if (state.history.length === 0) {
    return (
      <div className="card p-4 text-center text-sm text-muted">
        Nessuna partita giocata ancora. Lo storico apparirà qui.
      </div>
    );
  }
  return (
    <div className="card divide-y divide-line overflow-hidden">
      {state.history.map((h) => {
        const mvp = h.mvpId != null ? byId.get(h.mvpId) : undefined;
        return (
          <button
            key={h.id}
            onClick={() => router.push(`/partita/${h.id}`)}
            className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-white/5"
          >
            <div className="w-12 text-center">
              <div className="text-[10px] font-bold uppercase text-muted">{cap(fmtShort(h.startsAt))}</div>
            </div>
            <div className="font-display flex-1 text-lg tabular-nums">
              {h.scoreA ?? "-"} <span className="text-muted">–</span> {h.scoreB ?? "-"}
            </div>
            {mvp && (
              <div className="flex items-center gap-1.5 text-[11px] text-gold">
                <Crown size={13} />
                <Avatar player={mvp} size={24} />
                <span className="max-w-[70px] truncate font-bold">{mvp.name}</span>
              </div>
            )}
            <ChevronRight size={16} className="text-muted" />
          </button>
        );
      })}
    </div>
  );
}
