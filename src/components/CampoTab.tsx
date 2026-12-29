"use client";

import { useRef, useState } from "react";
import { Shuffle, Hand, Radio } from "lucide-react";
import type { LineupRow, Team } from "@/lib/types";
import { useApp } from "./ctx";
import { Avatar } from "./Avatar";
import { shortName } from "@/lib/client/format";
import { finalScore } from "@/lib/score";

const SWAP_PX = 30;

export function CampoTab() {
  const { state, byId, isAdmin, act, toast, openModal } = useApp();
  const [local, setLocal] = useState<LineupRow[] | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ id: number; x: number; y: number } | null>(null);
  const [shuffling, setShuffling] = useState(false);
  const pitchRef = useRef<HTMLDivElement>(null);
  const info = useRef<{ id: number; sx: number; sy: number; moved: boolean } | null>(null);

  const rows = local ?? state.lineup;
  const canEdit = isAdmin && state.match.status === "open";
  const teamA = rows.filter((r) => r.team === "A");
  const teamB = rows.filter((r) => r.team === "B");
  const maybeCount = rows.filter((r) => state.attendance[r.playerId] === "maybe").length;

  const pctFrom = (cx: number, cy: number) => {
    const r = pitchRef.current!.getBoundingClientRect();
    return {
      x: Math.max(4, Math.min(96, ((cx - r.left) / r.width) * 100)),
      y: Math.max(4, Math.min(96, ((cy - r.top) / r.height) * 100)),
      w: r.width,
      h: r.height,
    };
  };

  const commit = async (next: LineupRow[], action: Parameters<typeof act>[0]) => {
    setLocal(next);
    await act(action);
    setLocal(null);
  };

  const swap = (a: number, b: number) => {
    const ra = rows.find((r) => r.playerId === a);
    const rb = rows.find((r) => r.playerId === b);
    if (!ra || !rb) return;
    const next = rows.map((r) =>
      r.playerId === a
        ? { ...r, x: rb.x, y: rb.y, team: rb.team }
        : r.playerId === b
          ? { ...r, x: ra.x, y: ra.y, team: ra.team }
          : r,
    );
    commit(next, { type: "lineupSwap", a, b });
  };

  const onDown = (e: React.PointerEvent, id: number) => {
    if (!canEdit) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    info.current = { id, sx: e.clientX, sy: e.clientY, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const i = info.current;
    if (!i) return;
    if (!i.moved && Math.hypot(e.clientX - i.sx, e.clientY - i.sy) > 7) i.moved = true;
    if (i.moved) {
      const p = pctFrom(e.clientX, e.clientY);
      setDrag({ id: i.id, x: p.x, y: p.y });
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const i = info.current;
    info.current = null;
    if (!i) return;
    setDrag(null);
    if (!i.moved) {
      if (sel == null) setSel(i.id);
      else if (sel === i.id) setSel(null);
      else {
        swap(sel, i.id);
        setSel(null);
      }
      return;
    }
    const p = pctFrom(e.clientX, e.clientY);
    // dropped on another player -> swap
    let target: number | null = null;
    let best = SWAP_PX;
    for (const r of rows) {
      if (r.playerId === i.id) continue;
      const d = Math.hypot(((r.x - p.x) / 100) * p.w, ((r.y - p.y) / 100) * p.h);
      if (d < best) {
        best = d;
        target = r.playerId;
      }
    }
    setSel(null);
    if (target != null) {
      swap(i.id, target);
      return;
    }
    const team: Team = p.y < 50 ? "A" : "B";
    const next = rows.map((r) => (r.playerId === i.id ? { ...r, x: p.x, y: p.y, team } : r));
    commit(next, { type: "lineupMove", playerId: i.id, x: p.x, y: p.y });
  };

  const shuffle = async () => {
    setShuffling(true);
    setSel(null);
    const r = await act({ type: "shuffle" });
    setShuffling(false);
    if (r.ok) toast("Squadre rimescolate 🔀");
  };

  const members = (list: LineupRow[]) =>
    list
      .map((r) => byId.get(r.playerId))
      .filter(Boolean)
      .map((p) => p!);

  return (
    <div className="space-y-3 pb-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl">Campo Tattico</h1>
          <div className="flex items-center gap-1.5 text-[11px] text-muted">
            <Radio size={12} className="text-neon" />
            {canEdit ? "Trascina o tocca due giocatori per scambiarli" : "Aggiornamento in tempo reale"}
          </div>
        </div>
        {isAdmin && state.match.status === "open" && (
          <button className="btn btn-neon !px-3.5 !py-2.5 text-sm" onClick={shuffle} disabled={shuffling || rows.length < 2}>
            <Shuffle size={17} className={shuffling ? "animate-spin" : ""} /> Rimescola Squadre
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
        <span className="flex items-center gap-1.5 rounded-full bg-cyan-400/15 px-2.5 py-1 text-cyan-300">
          <i className="h-2.5 w-2.5 rounded-full bg-cyan-400" /> Squadra A · {teamA.length}
        </span>
        <span className="flex items-center gap-1.5 rounded-full bg-gold/15 px-2.5 py-1 text-gold">
          <i className="h-2.5 w-2.5 rounded-full bg-gold" /> Squadra B · {teamB.length}
        </span>
        {maybeCount > 0 && (
          <span className="flex items-center gap-1.5 rounded-full bg-no/15 px-2.5 py-1 text-no">
            <i className="maybe-ring h-2.5 w-2.5 rounded-full border-2 border-no" /> In forse · {maybeCount}
          </span>
        )}
      </div>

      {/* Pitch */}
      <div
        ref={pitchRef}
        className="relative w-full select-none overflow-hidden rounded-3xl border-2 border-white/15 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]"
        style={{ aspectRatio: "5 / 7" }}
      >
        <svg viewBox="0 0 100 140" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1f8a3b" />
              <stop offset="1" stopColor="#176b2e" />
            </linearGradient>
          </defs>
          <rect width="100" height="140" fill="url(#grass)" />
          {Array.from({ length: 7 }).map((_, i) => (
            <rect key={i} x="0" y={i * 20} width="100" height="10" fill="rgba(255,255,255,0.045)" />
          ))}
          <g fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="0.55">
            <rect x="3" y="3" width="94" height="134" rx="1" />
            <line x1="3" y1="70" x2="97" y2="70" />
            <circle cx="50" cy="70" r="11" />
            <path d="M 14 3 A 24 24 0 0 0 38 27 L 62 27 A 24 24 0 0 0 86 3" />
            <path d="M 14 137 A 24 24 0 0 1 38 113 L 62 113 A 24 24 0 0 1 86 137" />
            <path d="M 42 3 L 42 0.2 L 58 0.2 L 58 3" strokeWidth="0.8" />
            <path d="M 42 137 L 42 139.8 L 58 139.8 L 58 137" strokeWidth="0.8" />
          </g>
          <g fill="rgba(255,255,255,0.9)">
            <circle cx="50" cy="70" r="0.9" />
            <circle cx="50" cy="19" r="0.8" />
            <circle cx="50" cy="121" r="0.8" />
          </g>
        </svg>

        <div className="pointer-events-none absolute left-3 top-2 rounded bg-black/35 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-cyan-200">
          Squadra A
        </div>
        <div className="pointer-events-none absolute bottom-2 right-3 rounded bg-black/35 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-yellow-200">
          Squadra B
        </div>

        {rows.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center p-8 text-center">
            <div className="rounded-2xl bg-black/55 p-4 text-sm backdrop-blur">
              Nessun giocatore <b className="text-yes">Presente</b> o <b className="text-maybe">In forse</b>.
              <br />
              Le squadre appariranno appena arrivano le conferme.
            </div>
          </div>
        )}

        {rows.map((r) => {
          const p = byId.get(r.playerId);
          if (!p) return null;
          const isDrag = drag?.id === r.playerId;
          const x = isDrag ? drag!.x : r.x;
          const y = isDrag ? drag!.y : r.y;
          const maybe = state.attendance[r.playerId] === "maybe";
          const team: Team = isDrag ? (drag!.y < 50 ? "A" : "B") : r.team;
          return (
            <div
              key={r.playerId}
              className={`pitch-token absolute flex w-[76px] flex-col items-center ${isDrag ? "dragging" : ""} ${canEdit ? "" : "!cursor-default"}`}
              style={{
                left: `${x}%`,
                top: `${y}%`,
                transform: `translate(-50%, -42%) ${isDrag ? "scale(1.15)" : ""}`,
                transition: isDrag ? "none" : "left .35s ease, top .35s ease",
                zIndex: isDrag ? 50 : sel === r.playerId ? 20 : 10,
              }}
              onPointerDown={(e) => onDown(e, r.playerId)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={() => {
                info.current = null;
                setDrag(null);
              }}
            >
              <div className={`relative rounded-full ${sel === r.playerId ? "ring-4 ring-white ring-offset-2 ring-offset-transparent" : ""}`}>
                <Avatar player={p} size={46} ring={maybe ? "maybe" : team} />
                {maybe && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-no text-[10px] font-black">
                    ?
                  </span>
                )}
              </div>
              <div
                className={`mt-1 max-w-full truncate rounded-md px-1.5 py-[1px] text-[10px] font-extrabold leading-tight shadow ${
                  team === "A" ? "bg-cyan-950/85 text-cyan-100" : "bg-yellow-950/85 text-yellow-100"
                }`}
              >
                {shortName(p.name)}
              </div>
            </div>
          );
        })}
      </div>

      {canEdit && (
        <div className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-[11px] text-muted">
          <Hand size={14} /> Le modifiche che fai qui si sincronizzano subito con chi guarda il link.
        </div>
      )}

      {/* Fine partita: risultato e pagelle */}
      <div className="card p-3">
        <div className="font-display text-lg">Fine partita</div>
        {state.match.scoreA != null && (
          <div className="font-display my-1 text-center text-3xl tabular-nums">
            <span className="text-cyan-300">{state.match.scoreA}</span> – <span className="text-gold">{state.match.scoreB}</span>
          </div>
        )}
        {state.ratings.length > 0 && (
          <ul className="my-2 space-y-1.5">
            {[...state.ratings]
              .sort((a, b) => finalScore(b) - finalScore(a))
              .map((r) => (
                <li key={r.playerId} className="flex items-center gap-2 text-xs font-bold">
                  <span className="min-w-0 flex-1">
                    {byId.get(r.playerId)?.name}
                    <span className="ml-1 text-[10px] text-muted">
                      {[r.mvp && "MVP +1", r.bestGoal && "Miglior gol +2", r.missedGoal && "Gol sbagliato −1", r.missedPenalty && "Rigore −2"].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="font-display text-base">{finalScore(r).toFixed(1)}</span>
                </li>
              ))}
          </ul>
        )}
        <button className="btn btn-gold mt-2 w-full" onClick={() => openModal({ kind: isAdmin ? "results" : "admin" })}>
          {state.ratings.length ? "Modifica risultato e voti" : "Segna risultato e voti"}
        </button>
      </div>

      {/* Lists */}
      <div className="grid grid-cols-2 gap-3">
        {([
          ["A", "Squadra A", members(teamA), "text-cyan-300"],
          ["B", "Squadra B", members(teamB), "text-gold"],
        ] as const).map(([k, title, list, color]) => (
          <div key={k} className="card p-3">
            <div className={`font-display mb-2 text-sm ${color}`}>{title}</div>
            <ul className="space-y-1.5">
              {list.length === 0 && <li className="text-xs text-muted">—</li>}
              {list.map((p) => (
                <li key={p.id} className="flex items-center gap-2 text-xs font-bold">
                  <Avatar player={p} size={24} ring={state.attendance[p.id] === "maybe" ? "maybe" : null} />
                  <span className="truncate">{p.name}</span>
                  {state.attendance[p.id] === "maybe" && <span className="text-[9px] text-no">forse</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
