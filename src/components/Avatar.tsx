"use client";

import { User } from "lucide-react";

type P = { id: number; name: string; photoV: number };

function hue(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return h;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "");
}

export type RingKind = "A" | "B" | "maybe" | null;

const RING: Record<string, string> = {
  A: "linear-gradient(135deg,#7dd3fc,#22d3ee)",
  B: "linear-gradient(135deg,#fde68a,#f5c542)",
  gold: "linear-gradient(135deg,#fff1b8,#f5c542 45%,#b6ff2e)",
  maybe: "linear-gradient(135deg,#ff6b7a,#ff2438)",
};

/** Round "figurina" avatar: cartoon-posterized photo + golden frame + shine. */
export function Avatar({
  player,
  size = 44,
  ring = null,
  className = "",
}: {
  player: P;
  size?: number;
  ring?: RingKind;
  className?: string;
}) {
  const h = hue(player.name);
  const frame = RING[ring ?? "gold"];
  return (
    <div
      className={`relative shrink-0 rounded-full ${ring === "maybe" ? "maybe-ring border-2" : ""} ${className}`}
      style={{ width: size, height: size, padding: 2.5, background: frame }}
    >
      <div
        className="sticker-shine relative h-full w-full overflow-hidden rounded-full"
        style={{ background: `linear-gradient(160deg, hsl(${h} 60% 42%), hsl(${(h + 40) % 360} 55% 18%))` }}
      >
        {player.photoV > 0 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/players/${player.id}/photo?v=${player.photoV}`}
            alt={player.name}
            className="h-full w-full object-cover"
            style={{ filter: "saturate(1.25) contrast(1.08)" }}
            draggable={false}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-black text-white/90" style={{ fontSize: size * 0.36 }}>
            {size >= 36 ? initials(player.name).toUpperCase() : <User size={size * 0.5} />}
          </div>
        )}
      </div>
    </div>
  );
}

/** Portrait trading-card style sticker. */
export function Sticker({
  player,
  width = 84,
  footer,
  dim = false,
}: {
  player: P;
  width?: number;
  footer?: React.ReactNode;
  dim?: boolean;
}) {
  const h = hue(player.name);
  return (
    <div
      className={`relative shrink-0 rounded-2xl p-[3px] shadow-lg ${dim ? "opacity-60" : ""}`}
      style={{ width, background: RING.gold }}
    >
      <div className="relative overflow-hidden rounded-[0.85rem] bg-panel">
        <div
          className="sticker-shine relative overflow-hidden"
          style={{
            aspectRatio: "1 / 1.05",
            background: `linear-gradient(160deg, hsl(${h} 60% 42%), hsl(${(h + 40) % 360} 55% 16%))`,
          }}
        >
          {player.photoV > 0 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/players/${player.id}/photo?v=${player.photoV}`}
              alt={player.name}
              className="h-full w-full object-cover"
              style={{ filter: "saturate(1.25) contrast(1.08)" }}
              draggable={false}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-3xl font-black text-white/90">
              {initials(player.name).toUpperCase()}
            </div>
          )}
        </div>
        <div className="bg-gradient-to-b from-[#1b2a23] to-[#0d1512] px-1 py-1 text-center">
          <div className="truncate text-[11px] font-black uppercase leading-tight tracking-tight">{player.name}</div>
          {footer}
        </div>
      </div>
    </div>
  );
}
