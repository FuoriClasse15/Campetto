"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, CircleHelp, Minus, Plus, Trash2, X, ShieldCheck, Crown, Rocket } from "lucide-react";
import { BUDGET, type AttStatus, type PlayerView } from "@/lib/types";
import { MAX_PRICE, STATS, average } from "@/lib/card";
import { PlayerCard } from "./PlayerCard";
import { NotifySetup } from "./NotifySetup";
import { useApp, type ModalState } from "./ctx";
import { Avatar } from "./Avatar";
import { processPhoto } from "@/lib/client/photo";
import { toLocalInput } from "@/lib/client/format";
import { finalScore } from "@/lib/score";
import { FIELDS } from "@/lib/fields";
import { Calendar, FieldPicker, TimePicker } from "./MatchPicker";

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
      return <AddModal />;
    case "admin":
      return <AdminModal onLogin={onAdminLogin} />;
    case "settings":
      return <SettingsModal />;
    case "results":
      return <ResultsModal />;
    case "editPlayer":
      return <EditPlayerModal playerId={modal.playerId} />;
    case "card":
      return <CardModal playerId={modal.playerId} />;
  }
}

/* ------------------------------ Registrazione / accesso ------------------------------ */
function IdentityModal() {
  const { login, closeModal, toast } = useApp();
  const [mode, setMode] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode, name, pin, photo }),
      });
      const j = (await res.json()) as { ok: boolean; token?: string; error?: string };
      if (j.ok && j.token) {
        login(j.token);
        setDone(true);
        toast(mode === "register" ? "Benvenuto in squadra! ⚽" : "Bentornato!");
      } else toast(j.error ?? "Errore", "err");
    } catch {
      toast("Connessione assente", "err");
    }
    setBusy(false);
  };

  if (done)
    return (
      <Sheet title="Attiva le notifiche" onClose={closeModal}>
        <div className="space-y-4">
          <p className="text-sm text-white/80">Ultimo passo: così sai subito quando si gioca e dove.</p>
          <NotifySetup onDone={closeModal} />
          <button className="btn btn-ghost w-full" onClick={closeModal}>
            Chiudi
          </button>
        </div>
      </Sheet>
    );

  return (
    <Sheet title={mode === "register" ? "Registrati" : "Accedi"} onClose={closeModal}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(["register", "login"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={`btn !py-2 text-xs ${mode === m ? "btn-neon" : "btn-ghost"}`}>
              {m === "register" ? "Sono nuovo" : "Ho già un nome"}
            </button>
          ))}
        </div>
        <input className="input" placeholder="Il tuo nome, come ti chiamano gli amici" value={name} maxLength={50} autoCapitalize="words" onChange={(e) => setName(e.target.value)} />
        <input
          className="input text-center text-xl tracking-[0.4em]"
          type="password"
          inputMode="numeric"
          maxLength={8}
          placeholder="PIN"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        />
        <p className="text-xs text-muted">
          {mode === "register"
            ? "Scegli un PIN di almeno 4 cifre e ricordalo: il nome resta tuo e ti serve per entrare da un altro telefono."
            : "Scrivi il nome e il PIN che hai scelto."}
        </p>
        {mode === "register" && <PhotoPicker value={photo} onChange={setPhoto} name={name} />}
        <button className="btn btn-neon w-full !py-3" disabled={busy || name.trim().length < 2 || pin.length < 4} onClick={submit}>
          {mode === "register" ? "Entra in squadra" : "Accedi"}
        </button>
        <button className="btn btn-ghost w-full" onClick={closeModal}>
          Guardo soltanto
        </button>
      </div>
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
function AddModal() {
  const { act, closeModal, toast } = useApp();
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [status, setStatus] = useState<Exclude<AttStatus, "none">>("present");
  const [photo, setPhoto] = useState<string | null>(null);
  const [skill, setSkill] = useState(6);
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
      skill,
    });
    setBusy(false);
    if (r.ok) {
      toast("Giocatore aggiunto");
      closeModal();
    }
  };

  return (
    <Sheet title="Aggiungi Giocatore / Ospite" onClose={closeModal}>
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
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-muted">
              <span>Punteggio tecnico (nascosto)</span>
              <span className="text-gold">{skill.toFixed(1)}</span>
            </div>
            <input type="range" min={1} max={10} step={0.5} value={skill} onChange={(e) => setSkill(Number(e.target.value))} className="w-full accent-[#b6ff2e]" />
          </div>
        <button className="btn btn-neon w-full !py-3" disabled={busy} onClick={submit}>
          {busy ? "Salvo…" : "Aggiungi alla rosa"}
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
  const { state, act, closeModal, toast, isAdmin } = useApp();
  const router = useRouter();
  const m = state.match;
  const closed = m.status === "closed";
  const past = closed || new Date(m.startsAt).getTime() < Date.now();
  const [start] = useState(() => {
    // partita già giocata: proponi la prima settimana futura
    const d = new Date(m.startsAt);
    while (d.getTime() < Date.now()) d.setDate(d.getDate() + 7);
    return toLocalInput(d.toISOString());
  });
  const [date, setDate] = useState(start.slice(0, 10));
  const [time, setTime] = useState(start.slice(11));
  const [location, setLocation] = useState<string>(FIELDS.find((f) => f === m.location) ?? FIELDS[0]);
  const [busy, setBusy] = useState(false);
  const when = new Date(`${date}T${time}`);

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
      <div className="space-y-4">
        <Calendar value={date} onChange={setDate} />
        <TimePicker value={time} onChange={setTime} />
        <FieldPicker value={location} onChange={setLocation} />
        <div className="rounded-2xl border border-neon/40 bg-neon/10 p-3 text-center text-sm font-black">
          {when.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })} · ore {time}
          <div className="text-neon">{location}</div>
        </div>
        {!closed && (
          <button className="btn btn-neon w-full !py-3" disabled={busy} onClick={() => send("updateMatch")}>
            Salva la giornata {m.giornata} e avvisa tutti
          </button>
        )}
        {(isAdmin || past) && (
          <button className="btn btn-gold w-full" disabled={busy} onClick={() => send("newMatch")}>
            <Plus size={18} /> Crea una nuova giornata e avvisa tutti
          </button>
        )}
      </div>
    </Sheet>
  );
}

/* ------------------------------ Edit player (admin) ------------------------------ */
function EditPlayerModal({ playerId }: { playerId: number }) {
  const { byId, act, closeModal, openModal, toast } = useApp();
  const p = byId.get(playerId);
  const [name, setName] = useState(p?.name ?? "");
  const [skill, setSkill] = useState(p?.skill ?? 6);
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
        <button className="btn btn-gold w-full" onClick={() => openModal({ kind: "card", playerId })}>
          Modifica carta e costo
        </button>
        {p.registered && (
          <button
            className="btn btn-ghost w-full"
            onClick={async () => {
              if (!confirm(`Azzerare il PIN di ${p.name}? Dovrà registrarsi di nuovo con lo stesso nome.`)) return;
              const r = await act({ type: "updatePlayer", playerId, resetPin: true });
              if (r.ok) {
                toast("PIN azzerato");
                closeModal();
              }
            }}
          >
            Azzera PIN
          </button>
        )}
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

/* ------------------------------ Carta Fanta (admin) ------------------------------ */
function CardModal({ playerId }: { playerId: number }) {
  const { byId, act, closeModal, toast } = useApp();
  const p = byId.get(playerId);
  const [stats, setStats] = useState<number[]>(p?.card?.stats ?? STATS.map(() => 60));
  const [manual, setManual] = useState<number | null>(p?.card?.manual ?? null);
  const [price, setPrice] = useState(p?.price ?? 5);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!p) return null;
  const overall = manual ?? average(stats);
  const slider = (value: number, onChange: (n: number) => void, label: string) => (
    <input type="range" min={1} max={99} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-[#f5c542]" />
  );

  const save = async () => {
    setBusy(true);
    const r = await act({ type: "saveCard", playerId, stats, manual, price });
    const r2 = r.ok && photo ? await act({ type: "setPhoto", playerId, photo }) : r;
    setBusy(false);
    if (r2.ok) {
      toast("Carta salvata ✨");
      closeModal();
    }
  };

  return (
    <Sheet title="Carta giocatore" onClose={closeModal}>
      <div className="space-y-4">
        <div className="flex justify-center">
          <PlayerCard player={p} card={{ stats, manual }} price={price} width={200} photo={photo} />
        </div>
        <PhotoPicker value={photo} onChange={setPhoto} name={p.name} />
        <div className="space-y-2">
          {STATS.map((s, i) => {
            const set = (n: number) => setStats((v) => v.map((x, j) => (j === i ? Math.max(1, Math.min(99, n)) : x)));
            return (
              <div key={s.key} className="rounded-xl bg-black/25 px-3 py-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black">{s.name}</span>
                  <Stepper value={stats[i]} onChange={set} min={1} max={99} />
                </div>
                <div className="flex">{slider(stats[i], set, s.name)}</div>
              </div>
            );
          })}
        </div>
        <div className="rounded-2xl border border-gold/50 bg-gold/10 p-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-black text-gold">Media finale</div>
              <div className="text-[11px] text-muted">{manual == null ? "Calcolata dai sei valori" : `Scelta da te (media: ${average(stats)})`}</div>
            </div>
            <Stepper value={overall} onChange={setManual} min={1} max={99} />
          </div>
          {manual != null && (
            <button type="button" className="mt-2 text-[11px] font-bold text-neon" onClick={() => setManual(null)}>
              ↻ Torna alla media automatica
            </button>
          )}
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-neon/40 bg-neon/10 p-3">
          <div>
            <div className="text-sm font-black text-neon">Costo</div>
            <div className="text-[11px] text-muted">Ognuno ha {BUDGET} crediti per 3 giocatori</div>
          </div>
          <Stepper value={price} onChange={setPrice} min={1} max={MAX_PRICE} />
        </div>
        <button className="btn btn-gold w-full !py-3" disabled={busy} onClick={save}>
          {busy ? "Salvo…" : "Salva carta"}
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

const TONES = {
  gold: { box: "border-gold/50 bg-gold/10", text: "text-gold", on: "bg-gold text-black shadow-[0_0_14px_rgba(245,197,66,0.6)]" },
  neon: { box: "border-neon/50 bg-neon/10", text: "text-neon", on: "bg-neon text-black shadow-[0_0_14px_rgba(182,255,46,0.6)]" },
};

/** Scelta di un premio: si apre una griglia di figurine da toccare. */
function AwardPicker({
  title,
  bonus,
  icon,
  tone,
  players,
  value,
  onChange,
}: {
  title: string;
  bonus: string;
  icon: React.ReactNode;
  tone: keyof typeof TONES;
  players: PlayerView[];
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const t = TONES[tone];
  const chosen = players.find((p) => p.id === value);
  return (
    <div className={`rounded-2xl border p-3 ${t.box}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 text-left active:scale-[0.98]">
        {chosen ? <Avatar player={chosen} size={46} /> : <span className={`flex h-[46px] w-[46px] items-center justify-center rounded-full bg-black/30 ${t.text}`}>{icon}</span>}
        <span className="min-w-0 flex-1">
          <span className={`block text-[11px] font-black uppercase tracking-wider ${t.text}`}>{title}</span>
          <span className="font-display block truncate text-lg">{chosen?.name ?? "Tocca per scegliere"}</span>
        </span>
        <span className={`font-display rounded-xl px-2.5 py-1 text-lg ${t.on}`}>{bonus}</span>
      </button>
      {open && (
        <div className="pop-in mt-3 grid grid-cols-3 gap-2">
          {players.map((p) => {
            const on = p.id === value;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  onChange(on ? null : p.id);
                  setOpen(false);
                }}
                className={`flex min-w-0 flex-col items-center gap-1.5 rounded-2xl p-2 active:scale-90 ${on ? t.on : "bg-black/30"}`}
              >
                <Avatar player={p} size={44} />
                <span className="w-full truncate text-center text-[11px] font-extrabold">{p.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

type Row = { played: boolean; rating: number; missedGoal: boolean; missedPenalty: boolean };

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
        ? { played: true, rating: r.rating, missedGoal: r.missedGoal, missedPenalty: r.missedPenalty }
        : { played: !hasRatings && state.attendance[p.id] === "present", rating: 6, missedGoal: false, missedPenalty: false };
    }
    return init;
  });
  const [mvp, setMvp] = useState<number | null>(state.ratings.find((r) => r.mvp)?.playerId ?? null);
  const [best, setBest] = useState<number | null>(state.ratings.find((r) => r.bestGoal)?.playerId ?? null);

  const [scoreA, setScoreA] = useState<number>(m.scoreA ?? 0);
  const [scoreB, setScoreB] = useState<number>(m.scoreB ?? 0);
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
        const { rating, missedGoal, missedPenalty } = rows[p.id];
        return { playerId: p.id, rating, missedGoal, missedPenalty };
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
        </div>

        <div className="space-y-2">
          <AwardPicker title="MVP della Partita" bonus="+1" icon={<Crown size={20} />} tone="gold" players={playedList} value={mvp} onChange={setMvp} />
          <AwardPicker title="Miglior Goal" bonus="+2" icon={<Rocket size={20} />} tone="neon" players={playedList} value={best} onChange={setBest} />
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

        <div className="sticky -bottom-5 -mx-5 -mb-5 space-y-2 border-t border-line bg-panel p-4">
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
