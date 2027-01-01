"use client";

import { finalScore } from "@/lib/score";
import { useMemo, useState } from "react";
import { Trophy, Crown, Coins, Lock, Flag, Plus, Minus, RotateCcw, Pencil, UserRound } from "lucide-react";
import { BUDGET, PICK_COUNT, type LeaderEntry, type PlayerView } from "@/lib/types";
import { useApp } from "./ctx";
import { Avatar, Sticker } from "./Avatar";
import { FormBar } from "./Widgets";
import { PlayerCard } from "./PlayerCard";
import { overallOf } from "@/lib/card";

export function LegaTab() {
  const { state, byId, me, meView, isAdmin, act, openModal, toast } = useApp();
  const { picks, match } = state;
  const closed = match.status === "closed";
  const [selection, setSelection] = useState<number[] | null>(null);
  const [saving, setSaving] = useState(false);

  const chosen = selection ?? picks.mine;
  const spent = chosen.reduce((s, id) => s + (byId.get(id)?.price ?? 0), 0);
  const left = BUDGET - spent;
  const dirty = selection !== null && (selection.length !== picks.mine.length || selection.some((i) => !picks.mine.includes(i)));
  const submitted = me != null && picks.submitted.includes(me);

  const market = useMemo(
    () => state.players.filter((p) => p.active).sort((a, b) => b.price - a.price || a.name.localeCompare(b.name)),
    [state.players],
  );

  const toggle = (id: number) => {
    const cur = selection ?? picks.mine;
    setSelection(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  };

  const save = async () => {
    if (me == null) return;
    setSaving(true);
    const r = await act({ type: "setPicks", ownerId: me, picks: chosen });
    setSaving(false);
    if (r.ok) {
      toast("Rosa confermata! 🏆");
      setSelection(null);
    }
  };

  const standings = state.standings;
  const lastRatings = state.ratings;

  return (
    <div className="space-y-5 pb-4">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ffe08a] to-gold text-[#2a1d00] shadow-[0_0_24px_rgba(245,197,66,0.5)]">
          <Trophy size={26} />
        </div>
        <div>
          <h1 className="font-display text-2xl leading-none">Fanta-Camp Nou</h1>
          <div className="mt-1 text-[11px] text-muted">Mini-fantacalcio del gruppo · classifica live</div>
        </div>
      </div>

      {/* Admin controls */}
      {isAdmin && (
        <div className="card border-gold/40 p-3">
          <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-gold">Pannello Admin</div>
          {!closed ? (
            <button className="btn btn-gold w-full !py-3" onClick={() => openModal({ kind: "results" })}>
              <Flag size={18} /> Partita Terminata / Calcola Voti
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button className="btn btn-ghost" onClick={() => openModal({ kind: "results" })}>
                <Pencil size={16} /> Modifica pagelle
              </button>
              <button className="btn btn-ghost" onClick={() => act({ type: "reopen" })}>
                <RotateCcw size={16} /> Riapri partita
              </button>
              {state.isCurrent && (
                <button className="btn btn-neon col-span-2" onClick={() => openModal({ kind: "settings" })}>
                  <Plus size={18} /> Nuova partita
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Le carte */}
      <section>
        <h2 className="font-display text-lg">Le carte</h2>
        <div className="mb-2 text-[11px] text-muted">{isAdmin ? "Tocca una carta per impostare valori, media, costo e foto." : "Scorri per vedere tutti."}</div>
        {market.length === 0 ? (
          <div className="card p-4 text-center text-sm text-muted">Le carte compaiono quando qualcuno si registra.</div>
        ) : (
          <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
            {market.map((p) =>
              isAdmin ? (
                <button key={p.id} type="button" className="snap-start text-left active:scale-95" onClick={() => openModal({ kind: "card", playerId: p.id })}>
                  <PlayerCard player={p} card={p.card} price={p.price} />
                </button>
              ) : (
                <div key={p.id} className="snap-start">
                  <PlayerCard player={p} card={p.card} price={p.price} />
                </div>
              ),
            )}
          </div>
        )}
      </section>

      {/* League leaders */}
      <section>
        <h2 className="font-display mb-2 text-lg">Protagonisti della Lega</h2>
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
          <Leader title="MVP della Lega" emoji="👑" unit="MVP" list={state.leaders.mvps} byId={byId} />
          <Leader title="Goal più belli" emoji="🚀" unit="goal" list={state.leaders.bestGoals} byId={byId} />
          <Leader title="Re del Clamoroso" emoji="🤦" unit="errori" list={state.leaders.flops} byId={byId} />
        </div>
      </section>

      {/* Standings */}
      <section>
        <h2 className="font-display mb-2 text-lg">Classifica Generale</h2>
        <div className="card overflow-hidden">
          <div className="grid grid-cols-[28px_1fr_36px_44px_54px] items-center gap-2 border-b border-line px-3 py-2 text-[10px] font-black uppercase tracking-wider text-muted">
            <span>#</span>
            <span>Fantallenatore</span>
            <span className="text-center">G</span>
            <span className="text-center">Ult.</span>
            <span className="text-right">Punti</span>
          </div>
          {standings.length === 0 && (
            <div className="p-5 text-center text-sm text-muted">
              La classifica si accende dopo la prima partita giocata. Fai la tua rosa! 👇
            </div>
          )}
          {standings.map((s, i) => {
            const p = byId.get(s.ownerId);
            if (!p) return null;
            return (
              <div
                key={s.ownerId}
                className={`grid grid-cols-[28px_1fr_36px_44px_54px] items-center gap-2 border-b border-line/60 px-3 py-2 last:border-0 ${
                  s.ownerId === me ? "bg-neon/10" : i === 0 ? "bg-gold/10" : ""
                }`}
              >
                <span className={`font-display text-base ${i === 0 ? "text-gold" : i < 3 ? "text-white" : "text-muted"}`}>
                  {i === 0 ? <Crown size={18} className="text-gold" /> : i + 1}
                </span>
                <div className="flex min-w-0 items-center gap-2">
                  <Avatar player={p} size={30} />
                  <span className="truncate text-sm font-extrabold">{p.name}</span>
                </div>
                <span className="text-center text-xs text-muted">{s.played}</span>
                <span className="text-center text-xs font-bold text-white/70">{s.last?.toFixed(1)}</span>
                <span className={`font-display text-right text-lg tabular-nums ${i === 0 ? "text-gold" : "text-neon"}`}>
                  {s.total.toFixed(1)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Market */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-lg">Mercato · La mia rosa</h2>
          {picks.locked && (
            <span className="flex items-center gap-1 rounded-full bg-no/15 px-2 py-1 text-[10px] font-black uppercase text-no">
              <Lock size={11} /> Chiuso
            </span>
          )}
        </div>

        {me == null || !meView ? (
          <button
            onClick={() => openModal({ kind: "identity" })}
            className="card flex w-full items-center gap-3 border-gold/50 p-4 text-left"
          >
            <UserRound className="text-gold" />
            <div>
              <div className="text-sm font-black text-gold">Chi sei?</div>
              <div className="text-xs text-white/70">Scegli il tuo nome per comprare i 3 giocatori della tua rosa.</div>
            </div>
          </button>
        ) : (
          <>
            <div className="card p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Avatar player={meView} size={34} />
                  <div className="text-sm font-extrabold">{meView.name}</div>
                </div>
                <div className="flex items-center gap-1.5 rounded-full bg-gold/15 px-3 py-1.5">
                  <Coins size={16} className="text-gold" />
                  <span className={`font-display text-lg tabular-nums ${left < 0 ? "text-no" : "text-gold"}`}>{left}</span>
                  <span className="text-[10px] font-bold text-gold/70">/ {BUDGET} crediti</span>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {Array.from({ length: PICK_COUNT }).map((_, i) => {
                  const p = chosen[i] != null ? byId.get(chosen[i]) : undefined;
                  return p ? (
                    <div key={i} className="flex justify-center">
                      <PlayerCard player={p} card={p.card} price={p.price} width={96} />
                    </div>
                  ) : (
                    <div
                      key={i}
                      className="flex aspect-[1/1.3] items-center justify-center rounded-2xl border-2 border-dashed border-line text-xs font-bold text-muted"
                    >
                      Slot {i + 1}
                    </div>
                  );
                })}
              </div>
              {!picks.locked && (
                <button
                  className="btn btn-neon mt-3 w-full !py-3"
                  disabled={saving || chosen.length !== PICK_COUNT || left < 0 || (submitted && !dirty)}
                  onClick={save}
                >
                  {submitted && !dirty ? "Rosa confermata ✓" : submitted ? "Aggiorna la mia rosa" : "Conferma la mia rosa"}
                </button>
              )}
              {picks.locked && !submitted && (
                <div className="mt-3 rounded-xl bg-no/10 p-3 text-center text-xs font-bold text-no">
                  Il mercato è chiuso: non hai schierato la rosa per questa partita.
                </div>
              )}
            </div>

            {!picks.locked && (
              <div className="mt-3 space-y-2">
                <div className="text-[11px] text-muted">
                  Scegli esattamente {PICK_COUNT} giocatori. Il costo di ogni giocatore lo decide l'admin.
                </div>
                {market.map((p) => {
                  const on = chosen.includes(p.id);
                  const cant = !on && (chosen.length >= PICK_COUNT || p.price > left);
                  return <MarketRow key={p.id} p={p} on={on} cant={cant} status={state.attendance[p.id]} onClick={() => toggle(p.id)} />;
                })}
              </div>
            )}
          </>
        )}
      </section>

      {/* Everyone's squads after lock */}
      {picks.all && Object.keys(picks.all).length > 0 && (
        <section>
          <h2 className="font-display mb-2 text-lg">Le rose di questa partita</h2>
          <div className="space-y-2">
            {Object.entries(picks.all)
              .sort((a, b) => (picks.ownerScores[b[0]] ?? 0) - (picks.ownerScores[a[0]] ?? 0))
              .map(([owner, ids]) => {
                const o = byId.get(Number(owner));
                if (!o) return null;
                return (
                  <div key={owner} className="card p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Avatar player={o} size={30} />
                        <span className="text-sm font-extrabold">{o.name}</span>
                      </div>
                      {closed && (
                        <span className="font-display text-lg text-neon">{(picks.ownerScores[owner] ?? 0).toFixed(1)}</span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {ids.map((id) => {
                        const p = byId.get(id);
                        const r = lastRatings.find((x) => x.playerId === id);
                        return p ? (
                          <span key={id} className="flex items-center gap-1.5 rounded-full bg-black/30 py-1 pl-1 pr-2.5 text-[11px] font-bold">
                            <Avatar player={p} size={22} />
                            {p.name}
                            {closed && <span className="text-gold">{r ? finalScore(r).toFixed(1) : "S.V."}</span>}
                          </span>
                        ) : null;
                      })}
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      )}

      {/* Report cards */}
      {lastRatings.length > 0 && closed && (
        <section>
          <h2 className="font-display mb-2 text-lg">Pagelle della partita</h2>
          <div className="card divide-y divide-line/60 overflow-hidden">
            {[...lastRatings]
              .sort((a, b) => finalScore(b) - finalScore(a))
              .map((r) => {
                const p = byId.get(r.playerId);
                if (!p) return null;
                return (
                  <div key={r.playerId} className="flex items-center gap-3 px-3 py-2">
                    <Avatar player={p} size={32} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-extrabold">{p.name}</div>
                      <div className="flex flex-wrap gap-1 text-[9px] font-black uppercase">
                        {r.mvp && <span className="rounded bg-gold/20 px-1.5 py-0.5 text-gold">MVP +1</span>}
                        {r.bestGoal && <span className="rounded bg-neon/20 px-1.5 py-0.5 text-neon">Goal +2</span>}
                        {r.missedGoal && <span className="rounded bg-no/20 px-1.5 py-0.5 text-no">Clamoroso −1</span>}
                        {r.missedPenalty && <span className="rounded bg-no/20 px-1.5 py-0.5 text-no">Rigore −2</span>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-display text-xl tabular-nums text-neon">{finalScore(r).toFixed(1)}</div>
                      <div className="text-[9px] text-muted">base {r.rating.toFixed(1)}</div>
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
}


function Leader({
  title,
  emoji,
  unit,
  list,
  byId,
}: {
  title: string;
  emoji: string;
  unit: string;
  list: LeaderEntry[];
  byId: Map<number, PlayerView>;
}) {
  const top = list[0] ? byId.get(list[0].playerId) : undefined;
  return (
    <div className="card w-[150px] shrink-0 p-3 text-center">
      <div className="text-[10px] font-black uppercase tracking-wider text-muted">
        {emoji} {title}
      </div>
      {top ? (
        <>
          <div className="mt-2 flex justify-center">
            <Sticker player={top} width={84} footer={<div className="text-[10px] font-black text-neon">{list[0].value} {unit}</div>} />
          </div>
          {list.length > 1 && (
            <div className="mt-2 truncate text-[10px] text-muted">
              {list
                .slice(1)
                .map((l) => `${byId.get(l.playerId)?.name} ${l.value}`)
                .join(" · ")}
            </div>
          )}
        </>
      ) : (
        <div className="mt-6 text-xs text-muted">Nessun dato</div>
      )}
    </div>
  );
}

function MarketRow({
  p,
  on,
  cant,
  status,
  onClick,
}: {
  p: PlayerView;
  on: boolean;
  cant: boolean;
  status?: string;
  onClick: () => void;
}) {
  return (
    <div
      className={`card flex items-center gap-3 p-2.5 transition-all ${on ? "!border-neon bg-neon/5" : ""} ${
        cant ? "opacity-45" : ""
      }`}
    >
      <Avatar player={p} size={42} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-extrabold">{p.name}</span>
          {p.card && <span className="font-display rounded bg-[#ffd75e] px-1.5 text-xs text-[#2a1d00]">{overallOf(p.card)}</span>}
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              status === "present" ? "bg-yes" : status === "maybe" ? "bg-maybe" : status === "absent" ? "bg-no" : "bg-muted/50"
            }`}
            title="Presenza"
          />
        </div>
        <div className="mt-1 flex items-center gap-2 text-[10px] text-muted">
          <FormBar form={p.form} size="sm" />
          <span>{p.form.length ? `forma ${(p.form.reduce((a, b) => a + b, 0) / p.form.length).toFixed(1)}` : "nuovo"}</span>
        </div>
      </div>
      <div className="flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-gold">
        <Coins size={13} />
        <span className="font-display text-base">{p.price}</span>
      </div>
      <button
        onClick={onClick}
        disabled={cant}
        className={`flex h-9 w-9 items-center justify-center rounded-xl font-black ${on ? "bg-no text-white" : "bg-neon text-black"} disabled:opacity-40`}
        aria-label={on ? "Rimuovi" : "Acquista"}
      >
        {on ? <Minus size={18} /> : <Plus size={18} />}
      </button>
    </div>
  );
}
