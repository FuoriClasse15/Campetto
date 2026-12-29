"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Goal, ShieldCheck, ShieldOff, Trophy, Users, Check, X as XIcon } from "lucide-react";
import type { Action, ActResult, AppState } from "@/lib/types";
import { AppCtx, type Ctx, type ModalState, type Tab } from "./ctx";
import { ConvocazioniTab } from "./ConvocazioniTab";
import { CampoTab } from "./CampoTab";
import { LegaTab } from "./LegaTab";
import { ModalHost } from "./Modals";

const LS_ME = "calcetto_me";
const LS_TOKEN = "calcetto_admin";

export function App({ matchId }: { matchId: string }) {
  const router = useRouter();
  const [state, setState] = useState<AppState | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [offset, setOffset] = useState(0);
  const [ready, setReady] = useState(false);
  const [me, setMeState] = useState<number | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("convocazioni");
  const [modal, setModal] = useState<ModalState>(null);
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: "ok" | "err" }[]>([]);
  const [now, setNow] = useState(() => Date.now());

  const seq = useRef(0);
  const meRef = useRef<number | null>(null);
  const tokenRef = useRef<string | null>(null);
  const promptedRef = useRef(false);

  useEffect(() => {
    const m = localStorage.getItem(LS_ME);
    const t = localStorage.getItem(LS_TOKEN);
    const meId = m && /^\d+$/.test(m) ? Number(m) : null;
    meRef.current = meId;
    tokenRef.current = t;
    setMeState(meId);
    setToken(t);
    setReady(true);
  }, []);

  const setMe = useCallback((id: number | null) => {
    meRef.current = id;
    setMeState(id);
    if (id == null) localStorage.removeItem(LS_ME);
    else localStorage.setItem(LS_ME, String(id));
  }, []);

  const toast = useCallback((msg: string, kind: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000);
  }, []);

  const headers = useCallback(() => {
    const h: Record<string, string> = { "content-type": "application/json" };
    if (tokenRef.current) h["x-admin-token"] = tokenRef.current;
    return h;
  }, []);

  const refresh = useCallback(async () => {
    const s = seq.current;
    try {
      const q = meRef.current != null ? `?me=${meRef.current}` : "";
      const res = await fetch(`/api/matches/${matchId}/state${q}`, { headers: headers(), cache: "no-store" });
      if (res.status === 404) {
        setNotFound(true);
        return;
      }
      if (!res.ok) return;
      const j = (await res.json()) as AppState;
      if (s !== seq.current) return; // a mutation happened meanwhile: discard stale snapshot
      if (tokenRef.current && !j.isAdmin) {
        tokenRef.current = null;
        localStorage.removeItem(LS_TOKEN);
        setToken(null);
      }
      setOffset(j.now - Date.now());
      setState(j);
    } catch {
      /* offline: keep last state */
    }
  }, [matchId, headers]);

  // initial load + polling (real-time sync)
  useEffect(() => {
    if (!ready) return;
    refresh();
    const iv = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 3000);
    const vis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(iv);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [ready, refresh, me, token]);

  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  const patch = useCallback((fn: (s: AppState) => AppState) => {
    seq.current++;
    setState((s) => (s ? fn(s) : s));
  }, []);

  const act = useCallback(
    async (a: Action): Promise<ActResult> => {
      seq.current++;
      try {
        const res = await fetch(`/api/matches/${matchId}/act`, {
          method: "POST",
          headers: headers(),
          body: JSON.stringify(a),
        });
        const j = (await res.json()) as ActResult;
        if (!j.ok) toast(j.error ?? "Errore", "err");
        await refresh();
        return j;
      } catch {
        toast("Connessione assente", "err");
        await refresh();
        return { ok: false, error: "network" };
      }
    },
    [matchId, headers, toast, refresh],
  );

  const logoutAdmin = useCallback(() => {
    localStorage.removeItem(LS_TOKEN);
    tokenRef.current = null;
    setToken(null);
    toast("Modalità Admin disattivata");
  }, [toast]);

  const loginAdmin = useCallback(
    (t: string) => {
      localStorage.setItem(LS_TOKEN, t);
      tokenRef.current = t;
      setToken(t);
      toast("Modalità Admin attiva");
    },
    [toast],
  );

  const byId = useMemo(() => new Map((state?.players ?? []).map((p) => [p.id, p])), [state?.players]);
  const meView = me != null ? byId.get(me) : undefined;

  // forget identity if the player no longer exists
  useEffect(() => {
    if (state && me != null && (!byId.get(me) || !byId.get(me)!.active)) setMe(null);
  }, [state, me, byId, setMe]);

  // first visit from the WhatsApp link: ask "who are you?"
  useEffect(() => {
    if (!state || promptedRef.current || me != null) return;
    promptedRef.current = true;
    if (sessionStorage.getItem("calcetto_prompted")) return;
    sessionStorage.setItem("calcetto_prompted", "1");
    if (state.match.status === "open") setModal({ kind: "identity" });
  }, [state, me]);

  // ---- 1h reminder for "In forse" players ----
  const startMs = state ? new Date(state.match.startsAt).getTime() : 0;
  const msLeft = startMs - (now + offset);
  const myStatus = state && me != null ? state.attendance[me] : undefined;
  const reminderActive =
    !!state && state.match.status === "open" && myStatus === "maybe" && msLeft > 0 && msLeft <= 3600_000;

  useEffect(() => {
    if (!reminderActive || me == null) return;
    const key = `calcetto_reminded_${matchId}_${me}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    try {
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        navigator.serviceWorker?.ready.then((reg) =>
          reg.showNotification("⚽ Calcetto tra meno di 1 ora!", {
            body: "Sei segnato 'In forse': conferma se ci sei o meno.",
          }),
        );
      }
    } catch {
      /* ignore */
    }
  }, [reminderActive, me, matchId]);

  const ctx: Ctx | null = state
    ? {
        matchId,
        state,
        me,
        meView,
        setMe,
        isAdmin: state.isAdmin,
        act,
        refresh,
        patch,
        toast,
        openModal: setModal,
        closeModal: () => setModal(null),
        byId,
        tab,
        setTab,
        serverOffset: offset,
        logoutAdmin,
      }
    : null;

  if (notFound) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="text-5xl">🥅</div>
        <h1 className="font-display text-2xl">Partita non trovata</h1>
        <p className="text-muted">Il link potrebbe essere sbagliato.</p>
        <button className="btn btn-neon" onClick={() => router.push("/")}>
          Vai alla partita attuale
        </button>
      </div>
    );
  }

  if (!ctx) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-bounce text-5xl">⚽</div>
          <div className="font-display text-sm text-muted">Carico la partita…</div>
        </div>
      </div>
    );
  }

  const NAV: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "convocazioni", label: "Convocazioni", icon: <Users size={22} /> },
    { id: "campo", label: "Campo", icon: <Goal size={22} /> },
    { id: "lega", label: "Fanta-Lega", icon: <Trophy size={22} /> },
  ];

  return (
    <AppCtx.Provider value={ctx}>
      <div className="mx-auto min-h-dvh max-w-md pb-28">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-ink/85 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neon text-xl shadow-[0_0_18px_rgba(182,255,46,0.5)]">
              ⚽
            </div>
            <div className="leading-none">
              <div className="font-display text-[15px]">Calcetto Manager</div>
              <div className="mt-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-neon">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-neon" /> Fanta-League · Live
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {meView && (
              <button
                onClick={() => setModal({ kind: "identity" })}
                className="max-w-[88px] truncate rounded-full border border-line bg-panel px-2.5 py-1 text-[11px] font-bold"
                title="Cambia identità"
              >
                {meView.name}
              </button>
            )}
            <button
              onClick={() => (ctx.isAdmin ? logoutAdmin() : setModal({ kind: "admin" }))}
              className={`flex h-9 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-black uppercase ${
                ctx.isAdmin ? "border-gold bg-gold/15 text-gold" : "border-line bg-panel text-muted"
              }`}
              aria-label="Modalità Admin"
            >
              {ctx.isAdmin ? <ShieldCheck size={16} /> : <ShieldOff size={16} />}
              Admin
            </button>
          </div>
        </header>

        {!state!.isCurrent && (
          <button
            onClick={() => router.push("/")}
            className="mx-4 mb-2 w-[calc(100%-2rem)] rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-left text-xs font-bold text-gold"
          >
            Stai guardando una partita passata · Vai alla partita attuale →
          </button>
        )}

        {reminderActive && me != null && (
          <div className="pop-in mx-4 mb-3 rounded-2xl border border-maybe/60 bg-maybe/10 p-3">
            <div className="flex items-start gap-2">
              <Bell className="mt-0.5 shrink-0 text-maybe" size={18} />
              <div className="flex-1">
                <div className="text-sm font-black text-maybe">Si gioca tra meno di un&apos;ora!</div>
                <div className="text-xs text-white/70">Sei &quot;In forse&quot;: conferma la tua presenza.</div>
                <div className="mt-2 flex gap-2">
                  <button
                    className="btn btn-neon !px-3 !py-1.5 text-xs"
                    onClick={() => {
                      patch((s) => ({ ...s, attendance: { ...s.attendance, [me]: "present" } }));
                      act({ type: "setAttendance", playerId: me, status: "present" });
                    }}
                  >
                    <Check size={14} /> Ci sono
                  </button>
                  <button
                    className="btn btn-ghost !px-3 !py-1.5 text-xs"
                    onClick={() => {
                      patch((s) => ({ ...s, attendance: { ...s.attendance, [me]: "absent" } }));
                      act({ type: "setAttendance", playerId: me, status: "absent" });
                    }}
                  >
                    <XIcon size={14} /> Non vengo
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <main className="px-4">
          {tab === "convocazioni" && <ConvocazioniTab />}
          {tab === "campo" && <CampoTab />}
          {tab === "lega" && <LegaTab />}
        </main>

        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/92 backdrop-blur-lg">
          <div className="mx-auto grid max-w-md grid-cols-3">
            {NAV.map((n) => {
              const on = tab === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => {
                    setTab(n.id);
                    window.scrollTo({ top: 0 });
                  }}
                  className={`relative flex flex-col items-center gap-1 py-3 text-[11px] font-black uppercase tracking-wide transition-colors ${
                    on ? "text-neon" : "text-muted"
                  }`}
                >
                  {on && <span className="absolute top-0 h-[3px] w-10 rounded-b-full bg-neon shadow-[0_0_12px_#b6ff2e]" />}
                  <span className={`transition-transform ${on ? "-translate-y-0.5 scale-110" : ""}`}>{n.icon}</span>
                  {n.label}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="pointer-events-none fixed inset-x-0 top-16 z-[70] flex flex-col items-center gap-2 px-4">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pop-in pointer-events-auto rounded-xl px-4 py-2 text-sm font-bold shadow-xl ${
                t.kind === "err" ? "bg-no text-white" : "bg-neon text-black"
              }`}
            >
              {t.msg}
            </div>
          ))}
        </div>

        <ModalHost modal={modal} onAdminLogin={loginAdmin} />
      </div>
    </AppCtx.Provider>
  );
}

