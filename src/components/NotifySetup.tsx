"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { pushSupported, subscribePush } from "@/lib/client/push";

type Step = "loading" | "unsupported" | "off" | "working" | "on" | "asked" | "missing" | "denied" | "failed";

/** Attiva le notifiche, ne manda subito una di prova e chiede conferma. */
export function NotifySetup({ onDone }: { onDone?: () => void }) {
  const [step, setStep] = useState<Step>("loading");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    if (!pushSupported()) setStep("unsupported");
    else if (Notification.permission === "denied") setStep("denied");
    else if (Notification.permission === "granted")
      subscribePush()
        .then(() => setStep("on"))
        .catch(() => setStep("off"));
    else setStep("off");
  }, []);

  const test = async () => {
    setStep("working");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setStep("denied");
      const r = await subscribePush(true);
      if (r.sent) return setStep("asked");
      setDetail(`Il servizio notifiche ha risposto con errore ${r.status || "di rete"}.`);
      setStep("failed");
    } catch (e) {
      setDetail(e instanceof Error ? e.message : "");
      setStep("failed");
    }
  };

  const main = (text: string) => (
    <button type="button" className="btn btn-neon w-full !py-2.5 text-xs" onClick={test}>
      <BellRing size={16} /> {text}
    </button>
  );
  const note = "text-[11px] leading-snug text-muted";

  return (
    <div className="space-y-2">
      {step === "off" && main("Attiva le notifiche")}
      {step === "working" && <div className={note}>Invio la notifica di prova…</div>}
      {step === "on" && (
        <>
          <div className="text-[11px] font-bold text-neon">Notifiche attive ✓</div>
          {main("Mandami una prova")}
        </>
      )}
      {step === "asked" && (
        <>
          <div className="text-sm font-bold">Ti ho mandato una notifica di prova. Ti è arrivata?</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="btn btn-neon text-xs"
              onClick={() => {
                setStep("on");
                onDone?.();
              }}
            >
              Sì, arrivata
            </button>
            <button type="button" className="btn btn-ghost text-xs" onClick={() => setStep("missing")}>
              No
            </button>
          </div>
        </>
      )}
      {(step === "missing" || step === "denied") && (
        <>
          <div className={note}>
            Su Android apri Impostazioni, App, Chrome, Notifiche e attivale (anche per questo sito). Controlla che Non disturbare sia spento.
          </div>
          {main("Riprova")}
        </>
      )}
      {step === "unsupported" && (
        <div className={note}>
          Qui le notifiche non funzionano. Su Android apri il link in Chrome (non dentro WhatsApp) ed entra con nome e PIN. Su iPhone: Safari, Condividi,
          Aggiungi a Home.
        </div>
      )}
      {step === "failed" && (
        <>
          <div className="text-[11px] text-no">Attivazione non riuscita. {detail}</div>
          {main("Riprova")}
        </>
      )}
    </div>
  );
}
