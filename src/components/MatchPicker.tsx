"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, ChevronUp, ChevronDown, MapPin, Check } from "lucide-react";
import { FIELDS } from "@/lib/fields";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const label = "mb-1.5 block text-[11px] font-black uppercase tracking-wider text-muted";

export function Calendar({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [month, setMonth] = useState(() => new Date(`${value.slice(0, 7)}-01T12:00:00`));
  const y = month.getFullYear();
  const m = month.getMonth();
  const now = new Date();
  const today = iso(now.getFullYear(), now.getMonth(), now.getDate());
  const blanks = (new Date(y, m, 1).getDay() + 6) % 7; // la settimana parte da lunedì
  const length = new Date(y, m + 1, 0).getDate();
  const canBack = iso(y, m, 1) > today;
  const arrow = "flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 active:scale-90 disabled:opacity-25";
  return (
    <div className="rounded-2xl border border-line bg-black/25 p-3">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className={arrow} disabled={!canBack} onClick={() => setMonth(new Date(y, m - 1, 1, 12))} aria-label="Mese prima">
          <ChevronLeft size={18} />
        </button>
        <div className="font-display text-lg">{month.toLocaleDateString("it-IT", { month: "long", year: "numeric" })}</div>
        <button type="button" className={arrow} onClick={() => setMonth(new Date(y, m + 1, 1, 12))} aria-label="Mese dopo">
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["Lu", "Ma", "Me", "Gi", "Ve", "Sa", "Do"].map((d) => (
          <div key={d} className="text-[10px] font-black uppercase text-muted">{d}</div>
        ))}
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length }, (_, i) => {
          const day = iso(y, m, i + 1);
          const on = day === value;
          return (
            <button
              key={day}
              type="button"
              disabled={day < today}
              aria-pressed={on}
              onClick={() => onChange(day)}
              className={`aspect-square rounded-xl text-sm font-extrabold tabular-nums transition-all active:scale-90 disabled:opacity-25 ${
                on ? "scale-105 bg-neon text-black shadow-[0_0_14px_rgba(182,255,46,0.6)]" : day === today ? "border border-neon/60" : "bg-white/5"
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TimePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [h, min] = value.split(":").map(Number);
  const set = (nh: number, nm: number) => onChange(`${pad((nh + 24) % 24)}:${pad((nm + 60) % 60)}`);
  const wheel = (text: string, up: () => void, down: () => void, name: string) => (
    <div className="flex flex-col items-center gap-1">
      <button type="button" onClick={up} className="flex h-9 w-20 items-center justify-center rounded-xl bg-white/10 active:scale-90" aria-label={`${name} avanti`}>
        <ChevronUp size={20} />
      </button>
      <div className="font-display text-5xl tabular-nums text-neon">{text}</div>
      <button type="button" onClick={down} className="flex h-9 w-20 items-center justify-center rounded-xl bg-white/10 active:scale-90" aria-label={`${name} indietro`}>
        <ChevronDown size={20} />
      </button>
    </div>
  );
  return (
    <div>
      <span className={label}>Ora d&apos;inizio</span>
      <div className="rounded-2xl border border-line bg-black/25 p-3">
        <div className="flex items-center justify-center gap-3">
          {wheel(pad(h), () => set(h + 1, min), () => set(h - 1, min), "Ora")}
          <div className="font-display text-4xl text-muted">:</div>
          {wheel(pad(min), () => set(h, min + 15), () => set(h, min - 15), "Minuti")}
        </div>
        <div className="mt-3 grid grid-cols-5 gap-1.5">
          {["18:00", "19:00", "20:00", "21:00", "22:00"].map((t) => (
            <button key={t} type="button" onClick={() => onChange(t)} className={`btn !px-0 !py-1.5 text-xs ${value === t ? "btn-neon" : "btn-ghost"}`}>
              {t}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function FieldPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <span className={label}>Dove si gioca</span>
      <div className="space-y-2">
        {FIELDS.map((f) => {
          const on = f === value;
          return (
            <button
              key={f}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(f)}
              className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left active:scale-[0.98] ${
                on ? "border-neon bg-neon/15" : "border-line bg-black/25"
              }`}
            >
              <MapPin size={20} className={on ? "text-neon" : "text-muted"} />
              <span className="flex-1 text-sm font-extrabold">{f}</span>
              {on && <Check size={18} className="text-neon" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
