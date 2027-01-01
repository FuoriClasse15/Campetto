"use client";

import { createContext, useContext } from "react";
import type { Action, ActResult, AppState, PlayerView } from "@/lib/types";

export type ModalState =
  | null
  | { kind: "identity" }
  | { kind: "add" }
  | { kind: "admin" }
  | { kind: "settings" }
  | { kind: "results" }
  | { kind: "editPlayer"; playerId: number }
  | { kind: "card"; playerId: number };

export type Ctx = {
  matchId: string;
  state: AppState;
  me: number | null;
  meView: PlayerView | undefined;
  login: (token: string) => void;
  isAdmin: boolean;
  act: (a: Action) => Promise<ActResult>;
  refresh: () => Promise<void>;
  patch: (fn: (s: AppState) => AppState) => void;
  toast: (msg: string, kind?: "ok" | "err") => void;
  openModal: (m: ModalState) => void;
  closeModal: () => void;
  byId: Map<number, PlayerView>;
  tab: Tab;
  setTab: (t: Tab) => void;
  serverOffset: number;
  logoutAdmin: () => void;
};

export type Tab = "convocazioni" | "campo" | "lega";

export const AppCtx = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error("AppCtx missing");
  return c;
}
