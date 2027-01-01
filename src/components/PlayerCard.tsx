"use client";

import { STATS, overallOf, type Card } from "@/lib/card";

type P = { id: number; name: string; photoV: number };

const cut = (n: number) => `polygon(${n}px 0, 100% 0, 100% calc(100% - ${n}px), calc(100% - ${n}px) 100%, 0 100%, 0 ${n}px)`;

/** Figurina dorata del Fanta-Camp Nou. */
export function PlayerCard({
  player,
  card,
  price,
  width = 160,
  photo,
}: {
  player: P;
  card: Card | null | undefined;
  price: number;
  width?: number;
  /** Anteprima di una foto non ancora salvata. */
  photo?: string | null;
}) {
  const k = width / 160;
  const src = photo ?? (player.photoV > 0 ? `/api/players/${player.id}/photo?v=${player.photoV}` : null);
  return (
    <div
      className="shrink-0"
      style={{ width, padding: 3 * k, clipPath: cut(18 * k), background: "linear-gradient(135deg,#fff4c2,#d9a92e 35%,#ffe38a 60%,#a87912)" }}
    >
      <div style={{ clipPath: cut(16 * k), background: "linear-gradient(180deg,#173d27,#0a1a11)", padding: `${7 * k}px ${7 * k}px ${9 * k}px` }}>
        <div className="truncate text-center font-black uppercase text-[#ffe08a]" style={{ fontSize: 13 * k }}>
          {player.name}
        </div>
        <div className="relative mx-auto" style={{ marginTop: 4 * k, width: "100%", height: 88 * k }}>
          {/* cerchio di centrocampo */}
          <div className="absolute inset-x-0 top-1/2 h-px bg-white/25" />
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border-[#ffe08a] bg-[#1f6b38]"
            style={{ width: 84 * k, height: 84 * k, borderWidth: 2 * k }}
          >
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt={player.name} className="h-full w-full object-cover" draggable={false} />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-black text-white/80" style={{ fontSize: 30 * k }}>
                {player.name.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
          <div
            className="font-display absolute bottom-0 right-0 flex items-center justify-center rounded-full bg-[#ffd75e] text-[#2a1d00] shadow-lg"
            style={{ width: 36 * k, height: 36 * k, fontSize: 18 * k }}
          >
            {card ? overallOf(card) : "–"}
          </div>
        </div>
        <div className="grid grid-cols-3" style={{ gap: 3 * k, marginTop: 6 * k }}>
          {STATS.map((s, i) => (
            <div key={s.key} className="rounded bg-black/40 text-center leading-none" style={{ padding: `${3 * k}px 0` }}>
              <div className="font-display tabular-nums text-white" style={{ fontSize: 14 * k }}>
                {card ? card.stats[i] : "–"}
              </div>
              <div className="font-black text-[#ffe08a]/80" style={{ fontSize: 8 * k }}>
                {s.label}
              </div>
            </div>
          ))}
        </div>
        <div className="text-center font-black text-neon" style={{ marginTop: 5 * k, fontSize: 11 * k }}>
          {price} crediti
        </div>
      </div>
    </div>
  );
}
