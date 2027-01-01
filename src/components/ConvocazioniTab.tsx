"use client";

import { useMemo } from "react";
import { Check, CircleHelp, X, Plus, MessageCircle, Copy, Settings, Pencil, MapPin, Bell, UserRound } from "lucide-react";
import type { AttStatus } from "@/lib/types";
import { TARGET_PLAYERS } from "@/lib/types";
import { useApp } from "./ctx";
import { Avatar } from "./Avatar";
import { Countdown, HistoryWidget, NotifyWidget, WeatherWidget } from "./Widgets";
import { cap, fmtDay, fmtTime } from "@/lib/client/format";

const ORDER: Record<AttStatus, number> = { present: 0, maybe: 1, none: 2, absent: 3 };

const BTN: { s: Exclude<AttStatus, "none">; label: string; icon: React.ReactNode; on: string }[] = [
  { s: "present", label: "Presente", icon: <Check size={18} strokeWidth={3} />, on: "bg-yes text-black shadow-[0_0_14px_rgba(46,230,122,0.55)]" },
  { s: "maybe", label: "In forse", icon: <CircleHelp size={18} strokeWidth={3} />, on: "bg-maybe text-black shadow-[0_0_14px_rgba(255,163,26,0.55)]" },
  { s: "absent", label: "Assente", icon: <X size={18} strokeWidth={3} />, on: "bg-no text-white shadow-[0_0_14px_rgba(255,77,94,0.55)]" },
];

export function ConvocazioniTab() {
  const { state, me, meView, isAdmin, act, patch, openModal, toast, matchId } = useApp();
  const { match } = state;
  const closed = match.status === "closed";

  const active = useMemo(() => state.players.filter((p) => p.active), [state.players]);
  const att = state.attendance;
  const stat = (id: number): AttStatus => att[id] ?? "none";
  const counts = useMemo(() => {
    const c = { present: 0, maybe: 0, absent: 0, none: 0 };
    for (const p of active) c[stat(p.id)]++;
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, att]);

  const sorted = useMemo(
    () => [...active].sort(
      (a, b) => Number(b.id === me) - Number(a.id === me) || ORDER[stat(a.id)] - ORDER[stat(b.id)] || a.name.localeCompare(b.name),
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, att, me],
  );

  const url = () => `${window.location.origin}/partita/${matchId}`;
  const message = () =>
    `⚽ *CALCETTO* – ${cap(fmtDay(match.startsAt))} ore ${fmtTime(match.startsAt)}\n📍 ${match.location}\n\nChi c'è? Registrati col tuo nome e segna la presenza da qui 👇\n${url()}`;

  const share = () => window.open(`https://wa.me/?text=${encodeURIComponent(message())}`, "_blank");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      toast("Link copiato!");
    } catch {
      toast(url());
    }
  };

  const maybeNames = active.filter((p) => stat(p.id) === "maybe").map((p) => p.name);
  const nudge = () => {
    const msg = `⏰ *Calcetto ore ${fmtTime(match.startsAt)}* – ${match.location}\nIn forse: ${maybeNames.join(", ")}.\nConfermate se ci siete 👉 ${url()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const setStatus = (playerId: number, status: AttStatus) => {
    const next: AttStatus = stat(playerId) === status ? "none" : status;
    patch((s) => ({ ...s, attendance: { ...s.attendance, [playerId]: next } }));
    act({ type: "setAttendance", playerId, status: next });
  };

  const pct = Math.min(100, (counts.present / TARGET_PLAYERS) * 100);

  return (
    <div className="space-y-4 pb-4">
      {/* Il mio profilo, per primo */}
      {meView && (
        <section className="rounded-3xl border-2 border-neon/60 bg-neon/10 p-4">
          <div className="flex items-center gap-3">
            <Avatar player={meView} size={52} ring={stat(meView.id) === "maybe" ? "maybe" : null} />
            <div className="min-w-0 flex-1">
              <div className="font-display truncate text-xl">{meView.name}</div>
              <div className="text-xs text-white/70">
                {closed
                  ? "Partita giocata"
                  : `${cap(fmtDay(match.startsAt))} ore ${fmtTime(match.startsAt)}: ci sei?`}
              </div>
            </div>
          </div>
          {!closed && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {BTN.map((b) => (
                <button
                  key={b.s}
                  type="button"
                  aria-pressed={stat(meView.id) === b.s}
                  onClick={() => setStatus(meView.id, b.s)}
                  className={`btn !gap-1 !px-1 !py-3 text-xs ${stat(meView.id) === b.s ? b.on : "btn-ghost"}`}
                >
                  {b.icon} {b.label}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Identity */}
      {!meView && !isAdmin && (
        <button
          onClick={() => openModal({ kind: "identity" })}
          className="pop-in flex w-full items-center gap-3 rounded-2xl border border-gold/50 bg-gold/10 p-3 text-left"
        >
          <UserRound className="text-gold" />
          <div className="flex-1">
            <div className="text-sm font-black text-gold">Registrati o accedi</div>
            <div className="text-xs text-white/70">Scrivi il tuo nome per segnare la presenza.</div>
          </div>
        </button>
      )}

      {/* Share banner */}
      <section className="relative overflow-hidden rounded-3xl border border-neon/30 bg-gradient-to-br from-[#16351f] via-[#0f2417] to-[#0a1510] p-4 shadow-[0_18px_40px_-20px_rgba(182,255,46,0.45)]">
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-neon/15 blur-3xl" />
        <div className="relative">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-neon">
                Giornata {match.giornata} · {closed ? "giocata" : "prossima"}
              </div>
              <div className="font-display mt-1 text-[22px] leading-tight">{cap(fmtDay(match.startsAt))}</div>
              <div className="mt-1 flex items-center gap-3 text-sm text-white/75">
                <span className="font-black text-white">ore {fmtTime(match.startsAt)}</span>
                <span className="flex items-center gap-1">
                  <MapPin size={13} /> {match.location}
                </span>
              </div>
            </div>
            {(isAdmin || meView) && (
              <button
                onClick={() => openModal({ kind: "settings" })}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-black/30 text-white/80"
                aria-label="Impostazioni partita"
              >
                <Settings size={18} />
              </button>
            )}
          </div>
          <div className="mt-3">
            <Countdown iso={match.startsAt} closed={closed} />
          </div>
          {closed && match.scoreA != null && (
            <div className="font-display mt-3 text-4xl tabular-nums text-gold">
              {match.scoreA} – {match.scoreB}
            </div>
          )}
          <button
            className="btn btn-neon mt-4 w-full !py-3"
            onClick={() => openModal({ kind: isAdmin || meView ? "settings" : "identity" })}
          >
            📅 Scegli giorno, data e ora
          </button>
          <div className="mt-2 flex gap-2">
            <button className="btn btn-wa flex-1 !py-3 text-[15px]" onClick={share}>
              <MessageCircle size={20} /> Invia Link Convocazioni su WhatsApp
            </button>
            <button className="btn btn-ghost !px-3" onClick={copy} aria-label="Copia link">
              <Copy size={18} />
            </button>
          </div>
        </div>
      </section>

      {/* Counter */}
      <section className="card p-4">
        <div className="flex items-end justify-between">
          <div>
            <div className="font-display text-4xl leading-none tabular-nums">
              <span className="text-neon">{counts.present}</span>
              <span className="text-white/40">/{TARGET_PLAYERS}</span>
            </div>
            <div className="mt-1 text-xs font-black uppercase tracking-widest text-muted">Confermati</div>
          </div>
          <div className="flex gap-2 text-center text-[11px] font-bold">
            <Chip n={counts.maybe} label="Forse" cls="text-maybe border-maybe/40" />
            <Chip n={counts.absent} label="Assenti" cls="text-no border-no/40" />
            <Chip n={counts.none} label="No risp." cls="text-muted border-line" />
          </div>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-black/50">
          <div
            className="h-full rounded-full bg-gradient-to-r from-neon-dim to-neon shadow-[0_0_12px_#b6ff2e] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        {counts.present >= TARGET_PLAYERS ? (
          <div className="mt-2 text-xs font-bold text-neon">Squadre al completo! 🔥</div>
        ) : (
          <div className="mt-2 text-xs text-muted">Mancano {TARGET_PLAYERS - counts.present} giocatori per il calcetto a 5.</div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <WeatherWidget />
        <NotifyWidget />
      </div>

      {isAdmin && maybeNames.length > 0 && !closed && (
        <button onClick={nudge} className="card flex w-full items-center gap-3 border-maybe/40 p-3 text-left">
          <Bell className="text-maybe" size={20} />
          <div className="flex-1">
            <div className="text-sm font-black">Sollecita i {maybeNames.length} &quot;In forse&quot;</div>
            <div className="truncate text-xs text-muted">{maybeNames.join(", ")}</div>
          </div>
          <MessageCircle className="text-[#25d366]" size={20} />
        </button>
      )}

      {/* Roster */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-lg">Convocati</h2>
          <span className="text-xs text-muted">{active.length} in rosa</span>
        </div>
        <div className="space-y-2">
          {sorted.map((p) => {
            const s = stat(p.id);
            const isMe = p.id === me;
            const editable = isAdmin || (isMe && !closed);
            return (
              <div
                key={p.id}
                className={`card flex items-center gap-3 p-2.5 transition-colors ${
                  isMe ? "!border-neon/60" : ""
                } ${s === "absent" ? "opacity-70" : ""}`}
              >
                <Avatar player={p} size={46} ring={s === "maybe" ? "maybe" : null} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-extrabold">{p.name}</span>
                    {isAdmin && (
                      <button onClick={() => openModal({ kind: "editPlayer", playerId: p.id })} className="text-muted" aria-label="Modifica">
                        <Pencil size={13} />
                      </button>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide">
                    {isMe && <span className="rounded bg-neon px-1.5 py-0.5 text-black">Tu</span>}
                    {isAdmin && !p.registered && <span className="text-muted">Senza accesso</span>}
                    {p.guest && <span className="rounded bg-sky-400/20 px-1.5 py-0.5 text-sky-300">Ospite</span>}
                    {s === "none" && <span className="text-muted">Non risposto</span>}
                  </div>
                </div>
                <div className={`flex gap-1 ${editable ? "" : "pointer-events-none opacity-60"}`}>
                  {BTN.map((b) => (
                    <button
                      key={b.s}
                      aria-label={b.label}
                      title={b.label}
                      onClick={() => setStatus(p.id, b.s)}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-all active:scale-90 ${
                        s === b.s ? `${b.on} border-transparent` : "border-line bg-black/30 text-white/40"
                      }`}
                    >
                      {b.icon}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        {isAdmin && !closed && (
          <button className="btn btn-ghost mt-3 w-full border-dashed !py-3" onClick={() => openModal({ kind: "add" })}>
            <Plus size={18} /> Aggiungi Giocatore / Ospite
          </button>
        )}
      </section>

      <section>
        <h2 className="font-display mb-2 text-lg">Ultime partite</h2>
        <HistoryWidget />
      </section>
    </div>
  );
}

function Chip({ n, label, cls }: { n: number; label: string; cls: string }) {
  return (
    <div className={`min-w-[50px] rounded-xl border bg-black/25 px-2 py-1 ${cls}`}>
      <div className="font-display text-lg leading-none">{n}</div>
      <div className="mt-0.5 text-[9px] uppercase tracking-wider">{label}</div>
    </div>
  );
}
