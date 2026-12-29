"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, CircleHelp, Minus, Plus, Search, Trash2, X, ShieldCheck, Crown, Rocket } from "lucide-react";
import type { AttStatus } from "@/lib/types";
import { useApp, type ModalState } from "./ctx";
import { Avatar } from "./Avatar";
import { processPhoto } from "@/lib/client/photo";
import { toLocalInput } from "@/lib/client/format";
import { finalScore } from "@/lib/score";

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fade-in fixed inset-0 z-[60] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        className="pop-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-line bg-panel p-5 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl">{title}</h2>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10" aria-label="Chiudi">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ModalHost({ modal, onAdminLogin }: { modal: ModalState; onAdminLogin: (t: string) => void }) {
  if (!modal) return null;
  switch (modal.kind) {
    case "identity":
      return <IdentityModal />;
    case "add":
      return <AddModal self={!!modal.self} />;
    case "admin":
      return <AdminModal onLogin={onAdminLogin} />;
    case "settings":
      return <SettingsModal />;
    case "results":
      return <ResultsModal />;
    case "editPlayer":
      return <EditPlayerModal playerId={modal.playerId} />;
  }
}

/* ------------------------------ Identity ------------------------------ */
function IdentityModal() {
  const { state, setMe, closeModal, openModal, toast, me } = useApp();
  const [q, setQ] = useState("");
  const list = state.players
    .filter((p) => p.active && p.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Sheet title="Chi sei?" onClose={closeModal}>
      <p className="mb-3 text-sm text-muted">
        Scegli il tuo nome: lo ricorderemo su questo dispositivo, così potrai aggiornare da solo la tua presenza e giocare al fantacalcio.
      </p>
      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input className="input !pl-9" placeholder="Cerca il tuo nome…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="grid max-h-[42dvh] grid-cols-2 gap-2 overflow-y-auto">
        {list.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              setMe(p.id);
              closeModal();
              toast(`Ciao ${p.name}! 👋`);
            }}
            className={`flex items-center gap-2 rounded-xl border p-2 text-left active:scale-95 ${
              p.id === me ? "border-neon bg-neon/10" : "border-line bg-black/20"
            }`}
          >
            <Avatar player={p} size={36} />
            <span className="truncate text-sm font-bold">{p.name}</span>
          </button>
        ))}
        {list.length === 0 && <div className="col-span-2 py-4 text-center text-sm text-muted">Nessun risultato</div>}
      </div>
      <button className="btn btn-neon mt-4 w-full" onClick={() => openModal({ kind: "add", self: true })}>
        <Plus size={18} /> Non sono in lista: sono nuovo / ospite
      </button>
      <button className="btn btn-ghost mt-2 w-full" onClick={closeModal}>
        Guardo soltanto
      </button>
    </Sheet>
  );
}

/* ------------------------------ Photo picker ------------------------------ */
function PhotoPicker({ value, onChange, name }: { value: string | null; onChange: (v: string) => void; name: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useApp();
  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="relative h-20 w-20 shrink-0 rounded-full p-[3px]"
        style={{ background: "linear-gradient(135deg,#fff1b8,#f5c542 45%,#b6ff2e)" }}
      >
        <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-panel-2">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt={name} className="h-full w-full object-cover" />
          ) : (
            <Camera className="text-muted" />
          )}
        </div>
        {busy && <div className="absolute inset-0 animate-pulse rounded-full bg-white/20" />}
      </button>
      <div className="text-xs text-muted">
        <div className="font-bold text-white">Foto figurina</div>
        Scatta o carica una foto: la trasformiamo in un avatar stile cartoon sportivo.
        <input
          ref={ref}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBusy(true);
            try {
              onChange(await processPhoto(f));
            } catch {
              toast("Impossibile leggere la foto", "err");
            }
            setBusy(false);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}

const STATUS_OPTS: { s: Exclude<AttStatus, "none">; label: string; cls: string; icon: React.ReactNode }[] = [
  { s: "present", label: "Presente", cls: "bg-yes text-black", icon: <Check size={16} /> },
  { s: "maybe", label: "In forse", cls: "bg-maybe text-black", icon: <CircleHelp size={16} /> },
  { s: "absent", label: "Assente", cls: "bg-no text-white", icon: <X size={16} /> },
];

/* ------------------------------ Add player ------------------------------ */
function AddModal({ self }: { self: boolean }) {
  const { isAdmin, act, closeModal, setMe, toast } = useApp();
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [status, setStatus] = useState<Exclude<AttStatus, "none">>("present");
  const [photo, setPhoto] = useState<string | null>(null);
  const [skill, setSkill] = useState(6.5);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (first.trim().length < 2 || last.trim().length < 2) {
      toast("Inserisci Nome e Cognome", "err");
      return;
    }
    setBusy(true);
    const r = await act({
      type: "addPlayer",
      name: `${first.trim()} ${last.trim()}`,
      status,
      photo,
      ...(isAdmin ? { skill } : {}),
    });
    setBusy(false);
    if (r.ok) {
      if (self && typeof r.playerId === "number") setMe(r.playerId);
      toast(self ? "Benvenuto in squadra! ⚽" : "Giocatore aggiunto");
      closeModal();
    }
  };

  return (
    <Sheet title={self ? "Registrati" : "Aggiungi Giocatore / Ospite"} onClose={closeModal}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <input className="input" placeholder="Nome" value={first} onChange={(e) => setFirst(e.target.value)} autoCapitalize="words" />
          <input className="input" placeholder="Cognome" value={last} onChange={(e) => setLast(e.target.value)} autoCapitalize="words" />
        </div>
        <div>
          <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-muted">Ci sei?</div>
          <div className="grid grid-cols-3 gap-2">
            {STATUS_OPTS.map((o) => (
              <button
                key={o.s}
                type="button"
                onClick={() => setStatus(o.s)}
                className={`btn !gap-1 !px-2 !py-2.5 text-xs ${status === o.s ? o.cls : "btn-ghost"}`}
              >
                {o.icon} {o.label}
              </button>
            ))}
          </div>
        </div>
        <PhotoPicker value={photo} onChange={setPhoto} name={first} />
        {isAdmin ? (
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-muted">
              <span>Punteggio tecnico (nascosto)</span>
              <span className="text-gold">{skill.toFixed(1)}</span>
            </div>
            <input type="range" min={1} max={10} step={0.5} value={skill} onChange={(e) => setSkill(Number(e.target.value))} className="w-full accent-[#b6ff2e]" />
          </div>
        ) : (
          <p className="rounded-xl bg-white/5 p-3 text-xs text-muted">
            Il livello tecnico lo assegna l&apos;organizzatore e resta riservato: serve solo a bilanciare le squadre.
          </p>
        )}
        <button className="btn btn-neon w-full !py-3" disabled={busy} onClick={submit}>
          {busy ? "Salvo…" : self ? "Entra in squadra" : "Aggiungi alla rosa"}
        </button>
      </div>
    </Sheet>
  );
}

/* ------------------------------ Admin login ------------------------------ */
function AdminModal({ onLogin }: { onLogin: (t: string) => void }) {
  const { closeModal, toast, refresh } = useApp();
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pin }) });
      const j = (await res.json()) as { ok: boolean; token?: string; error?: string };
      if (j.ok && j.token) {
        onLogin(j.token);
        closeModal();
        setTimeout(refresh, 50);
      } else toast(j.error ?? "PIN errato", "err");
    } catch {
      toast("Connessione assente", "err");
    }
    setBusy(false);
  };
  return (
    <Sheet title="Modalità Admin" onClose={closeModal}>
      <div className="mb-4 flex items-center gap-3 text-sm text-muted">
        <ShieldCheck className="text-gold" /> Inserisci il PIN dell&apos;organizzatore per gestire squadre, punteggi e pagelle.
      </div>
      <input
        className="input text-center text-2xl tracking-[0.5em]"
        type="password"
        inputMode="numeric"
        autoFocus
        placeholder="••••"
        value={pin}
        onChange={(e) => setPin(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && go()}
      />
      <button className="btn btn-gold mt-4 w-full !py-3" disabled={busy || !pin} onClick={go}>
        Entra come Admin
      </button>
    </Sheet>
  );
}

/* ------------------------------ Match settings ------------------------------ */
function SettingsModal() {
  const { state, act, closeModal, toast } = useApp();
  const router = useRouter();
  const m = state.match;
  const closed = m.status === "closed";
  const [start] = useState(() => {
    // partita già giocata: proponi la settimana dopo (o la prima data futura)
    const d = new Date(m.startsAt);
    if (closed) do d.setDate(d.getDate() + 7); while (d.getTime() < Date.now());
    return toLocalInput(d.toISOString());
  });
  const [date, setDate] = useState(start.slice(0, 10));
  const [time, setTime] = useState(start.slice(11));
  const [location, setLocation] = useState(m.location);
  const [busy, setBusy] = useState(false);

  const when = new Date(`${date}T${time}`);
  const valid = !isNaN(when.getTime());
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return { value: toLocalInput(d.toISOString()).slice(0, 10), d };
  });
  const label = "mb-1 block text-[11px] font-black uppercase tracking-wider text-muted";

  const send = async (type: "newMatch" | "updateMatch") => {
    if (when.getTime() < Date.now()) return toast("Scegli una data futura", "err");
    setBusy(true);
    const r = await act({ type, startsAt: when.toISOString(), location, city: "Saponara" });
    setBusy(false);
    if (!r.ok) return;
    toast(`Salvato. Notifiche inviate: ${Number(r.notified ?? 0)}`);
    closeModal();
    if (typeof r.id === "string") router.push(`/partita/${r.id}`);
  };

  return (
    <Sheet title="Organizza la giornata" onClose={closeModal}>
      <div className="space-y-3">
        <div>
          <span className={label}>Giorno</span>
          <div className="grid grid-cols-4 gap-2">
            {days.map(({ value, d }) => (
              <button key={value} type="button" onClick={() => setDate(value)} className={`btn !px-1 !py-2 text-xs ${date === value ? "btn-neon" : "btn-ghost"}`}>
                {d.toLocaleDateString("it-IT", { weekday: "short", day: "numeric" })}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className={label}>Data (anche più avanti)</span>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="block">
          <span className={label}>Ora</span>
          <input type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <label className="block">
          <span className={label}>Campo</span>
          <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} />
        </label>
        {valid && (
          <div className="rounded-xl bg-white/5 p-3 text-center text-sm font-bold">
            {when.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · ore {time}
          </div>
        )}
        {!closed && (
          <button className="btn btn-neon w-full !py-3" disabled={busy || !valid} onClick={() => send("updateMatch")}>
            Salva la giornata {m.giornata} e avvisa tutti
          </button>
        )}
        <button className="btn btn-gold w-full" disabled={busy || !valid} onClick={() => send("newMatch")}>
          <Plus size={18} /> Crea una nuova giornata e avvisa tutti
        </button>
        <p className="text-center text-[11px] text-muted">Con una nuova giornata le presenze ripartono da zero.</p>
      </div>
    </Sheet>
  );
}

/* ------------------------------ Edit player (admin) ------------------------------ */
function EditPlayerModal({ playerId }: { playerId: number }) {
  const { byId, act, closeModal, toast } = useApp();
  const p = byId.get(playerId);
  const [name, setName] = useState(p?.name ?? "");
  const [skill, setSkill] = useState(p?.skill ?? 6.5);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!p) return null;
  return (
    <Sheet title="Modifica giocatore" onClose={closeModal}>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Avatar player={p} size={48} />
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <PhotoPicker value={photo} onChange={setPhoto} name={p.name} />
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-muted">
            <span>Punteggio tecnico (solo admin)</span>
            <span className="text-gold">{skill.toFixed(1)}</span>
          </div>
          <input type="range" min={1} max={10} step={0.5} value={skill} onChange={(e) => setSkill(Number(e.target.value))} className="w-full accent-[#b6ff2e]" />
        </div>
        <button
          className="btn btn-neon w-full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const r = await act({ type: "updatePlayer", playerId, name, skill });
            if (r.ok && photo) await act({ type: "setPhoto", playerId, photo });
            setBusy(false);
            if (r.ok) {
              toast("Giocatore aggiornato");
              closeModal();
            }
          }}
        >
          Salva
        </button>
        <button
          className="btn w-full border border-no/40 bg-no/10 text-no"
          onClick={async () => {
            if (!confirm(`Rimuovere ${p.name} dalla rosa?`)) return;
            const r = await act({ type: "removePlayer", playerId });
            if (r.ok) {
              toast("Giocatore rimosso");
              closeModal();
            }
          }}
        >
          <Trash2 size={16} /> Rimuovi dalla rosa
        </button>
      </div>
    </Sheet>
  );
}

/* ------------------------------ Results / pagelle ------------------------------ */
function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 99,
  fmt,
}: {
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  max?: number;
  fmt?: (n: number) => string;
}) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 active:scale-90" onClick={() => onChange(Math.max(min, value - step))}>
        <Minus size={14} />
      </button>
      <span className="font-display w-10 text-center text-lg tabular-nums">{fmt ? fmt(value) : value}</span>
      <button type="button" className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 active:scale-90" onClick={() => onChange(Math.min(max, value + step))}>
        <Plus size={14} />
      </button>
    </div>
  );
}

type Row = { played: boolean; rating: number; goals: number; missedGoal: boolean; missedPenalty: boolean };

function ResultsModal() {
  const { state, act, closeModal, toast } = useApp();
  const m = state.match;
  const active = useMemo(() => state.players.filter((p) => p.active), [state.players]);
  const teamOf = useMemo(() => new Map(state.lineup.map((l) => [l.playerId, l.team])), [state.lineup]);

  const [rows, setRows] = useState<Record<number, Row>>(() => {
    const init: Record<number, Row> = {};
    const hasRatings = state.ratings.length > 0;
    for (const p of active) {
      const r = state.ratings.find((x) => x.playerId === p.id);
      init[p.id] = r
        ? { played: true, rating: r.rating, goals: r.goals, missedGoal: r.missedGoal, missedPenalty: r.missedPenalty }
        : { played: !hasRatings && state.attendance[p.id] === "present", rating: 6, goals: 0, missedGoal: false, missedPenalty: false };
    }
    return init;
  });
  const [mvp, setMvp] = useState<number | null>(state.ratings.find((r) => r.mvp)?.playerId ?? null);
  const [best, setBest] = useState<number | null>(state.ratings.find((r) => r.bestGoal)?.playerId ?? null);

  const goalsOf = (t: "A" | "B") =>
    active.reduce((s, p) => s + (rows[p.id]?.played && teamOf.get(p.id) === t ? rows[p.id].goals : 0), 0);
  const [scoreA, setScoreA] = useState<number>(m.scoreA ?? goalsOf("A"));
  const [scoreB, setScoreB] = useState<number>(m.scoreB ?? goalsOf("B"));
  const [busy, setBusy] = useState(false);

  const sorted = useMemo(
    () =>
      [...active].sort((a, b) => {
        const ta = teamOf.get(a.id) ?? "Z";
        const tb = teamOf.get(b.id) ?? "Z";
        return ta.localeCompare(tb) || a.name.localeCompare(b.name);
      }),
    [active, teamOf],
  );
  const playedList = sorted.filter((p) => rows[p.id]?.played);

  const set = (id: number, patch: Partial<Row>) => setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } }));

  const save = async (close: boolean) => {
    setBusy(true);
    const ids = new Set(playedList.map((p) => p.id));
    const r = await act({
      type: "saveResults",
      scoreA,
      scoreB,
      rows: playedList.map((p) => {
        const { rating, goals, missedGoal, missedPenalty } = rows[p.id];
        return { playerId: p.id, rating, goals, missedGoal, missedPenalty };
      }),
      mvpId: mvp != null && ids.has(mvp) ? mvp : null,
      bestGoalId: best != null && ids.has(best) ? best : null,
      close,
    });
    setBusy(false);
    if (r.ok) {
      toast(close ? "Partita chiusa: voti calcolati! 🏆" : "Bozza salvata");
      closeModal();
    }
  };

  const picker = (
    title: string,
    bonus: string,
    icon: React.ReactNode,
    cls: string,
    value: number | null,
    setter: (v: number | null) => void,
  ) => (
    <div className={`rounded-2xl border p-3 ${cls}`}>
      <div className="mb-1.5 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-black">
          {icon} {title}
        </div>
        <span className="font-display text-base">{bonus}</span>
      </div>
      <select className="input !py-2" value={value ?? ""} onChange={(e) => setter(e.target.value ? Number(e.target.value) : null)}>
        <option value="">— Nessuno —</option>
        {playedList.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <Sheet title="Pagelle & Risultato" onClose={closeModal}>
      <div className="space-y-4">
        <div className="card p-3">
          <div className="mb-2 text-center text-[10px] font-black uppercase tracking-widest text-muted">Risultato finale</div>
          <div className="flex items-center justify-around">
            <div className="text-center">
              <div className="mb-1 text-xs font-bold text-cyan-300">Squadra A</div>
              <Stepper value={scoreA} onChange={setScoreA} />
            </div>
            <span className="font-display text-2xl text-muted">–</span>
            <div className="text-center">
              <div className="mb-1 text-xs font-bold text-gold">Squadra B</div>
              <Stepper value={scoreB} onChange={setScoreB} />
            </div>
          </div>
          <button
            className="mt-2 w-full text-center text-[11px] font-bold text-neon"
            onClick={() => {
              setScoreA(goalsOf("A"));
              setScoreB(goalsOf("B"));
            }}
          >
            ↻ Calcola dai gol dei giocatori
          </button>
        </div>

        <div className="space-y-2">
          {picker("MVP della Partita", "+1", <Crown size={18} className="text-gold" />, "border-gold/50 bg-gold/10", mvp, setMvp)}
          {picker("Miglior Goal", "+2", <Rocket size={18} className="text-neon" />, "border-neon/40 bg-neon/10", best, setBest)}
        </div>

        <div>
          <div className="mb-2 text-[11px] font-black uppercase tracking-wider text-muted">
            Voti base · chi è sceso in campo ({playedList.length})
          </div>
          <div className="space-y-2">
            {sorted.map((p) => {
              const r = rows[p.id];
              const t = teamOf.get(p.id);
              return (
                <div key={p.id} className={`rounded-2xl border p-2.5 ${r.played ? "border-neon/40 bg-neon/5" : "border-line bg-black/20"}`}>
                  <div className="flex items-center gap-2">
                    <Avatar player={p} size={34} ring={state.attendance[p.id] === "maybe" ? "maybe" : null} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-extrabold">{p.name}</div>
                      <div className="text-[10px] font-bold uppercase text-muted">
                        {t ? `Squadra ${t}` : "Fuori formazione"}
                        {state.attendance[p.id] === "maybe" && <span className="ml-1 text-no">· in forse</span>}
                      </div>
                    </div>
                    <button
                      onClick={() => set(p.id, { played: !r.played })}
                      className={`btn !px-3 !py-1.5 text-xs ${r.played ? "btn-neon" : "btn-ghost"}`}
                    >
                      {r.played ? "Ha giocato" : "Non c'era"}
                    </button>
                  </div>
                  {r.played && (
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-line/60 pt-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black uppercase text-muted">Voto</span>
                        <Stepper value={r.rating} onChange={(v) => set(p.id, { rating: v })} step={0.5} min={1} max={10} fmt={(n) => n.toFixed(1)} />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black uppercase text-muted">Gol</span>
                        <Stepper value={r.goals} onChange={(v) => set(p.id, { goals: v })} max={30} />
                      </div>
                    </div>
                  )}
                  {r.played && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {([["missedGoal", "Gol clamoroso sbagliato −1"], ["missedPenalty", "Rigore sbagliato −2"]] as const).map(([k, text]) => (
                        <button key={k} type="button" aria-pressed={r[k]} onClick={() => set(p.id, { [k]: !r[k] })} className={`btn !px-2.5 !py-1.5 text-[11px] ${r[k] ? "bg-no text-white" : "btn-ghost"}`}>
                          {text}
                        </button>
                      ))}
                      <span className="font-display ml-auto text-sm text-gold">
                        Totale {finalScore({ ...r, mvp: mvp === p.id, bestGoal: best === p.id }).toFixed(1)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="sticky bottom-0 -mx-5 -mb-5 space-y-2 border-t border-line bg-panel p-4">
          <button className="btn btn-gold w-full !py-3" disabled={busy || playedList.length === 0} onClick={() => save(true)}>
            {m.status === "closed" ? "Salva modifiche" : "Chiudi partita e calcola voti"}
          </button>
          {m.status !== "closed" && (
            <button className="btn btn-ghost w-full" disabled={busy} onClick={() => save(false)}>
              Salva bozza
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
