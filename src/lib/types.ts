export type AttStatus = "present" | "maybe" | "absent" | "none";
export type Team = "A" | "B";

export const BUDGET = 25;
export const PICK_COUNT = 3;
export const TARGET_PLAYERS = 10;

export type PlayerView = {
  id: number;
  name: string;
  guest: boolean;
  active: boolean;
  photoV: number;
  /** Only present for admins. */
  skill?: number;
  /** Only present for admins. */
  registered?: boolean;
  price: number;
  card: import("./card").Card | null;
  /** Last (up to 5) base ratings, oldest first. */
  form: number[];
};

export type MatchView = {
  id: string;
  giornata: number;
  startsAt: string;
  location: string;
  city: string;
  status: "open" | "closed";
  scoreA: number | null;
  scoreB: number | null;
};

export type LineupRow = { playerId: number; team: Team; x: number; y: number };

export type RatingRow = {
  playerId: number;
  rating: number;
  goals: number;
  mvp: boolean;
  bestGoal: boolean;
  missedGoal: boolean;
  missedPenalty: boolean;
};

export type Standing = {
  ownerId: number;
  total: number;
  played: number;
  last: number | null;
  history: number[];
};

export type LeaderEntry = { playerId: number; value: number };

export type HistoryItem = {
  id: string;
  startsAt: string;
  location: string;
  scoreA: number | null;
  scoreB: number | null;
  mvpId: number | null;
  teamA: number[];
  teamB: number[];
};

export type AppState = {
  now: number;
  match: MatchView;
  isAdmin: boolean;
  me: number | null;
  players: PlayerView[];
  attendance: Record<string, AttStatus>;
  lineup: LineupRow[];
  picks: {
    locked: boolean;
    submitted: number[];
    mine: number[];
    all: Record<string, number[]> | null;
    ownerScores: Record<string, number>;
  };
  ratings: RatingRow[];
  standings: Standing[];
  leaders: { scorers: LeaderEntry[]; mvps: LeaderEntry[]; flops: LeaderEntry[]; bestGoals: LeaderEntry[] };
  history: HistoryItem[];
  isCurrent: boolean;
};

export type SaveResultsPayload = {
  scoreA: number;
  scoreB: number;
  rows: { playerId: number; rating: number; goals?: number; missedGoal: boolean; missedPenalty: boolean }[];
  mvpId: number | null;
  bestGoalId: number | null;
  close: boolean;
};

export type Action =
  | { type: "setAttendance"; playerId: number; status: AttStatus }
  | { type: "addPlayer"; name: string; status: AttStatus; photo?: string | null; skill?: number }
  | { type: "setPhoto"; playerId: number; photo: string | null }
  | { type: "updatePlayer"; playerId: number; name?: string; skill?: number; resetPin?: boolean }
  | { type: "removePlayer"; playerId: number }
  | { type: "saveCard"; playerId: number; stats: number[]; manual: number | null; price: number }
  | { type: "shuffle" }
  | { type: "lineupMove"; playerId: number; x: number; y: number }
  | { type: "lineupSwap"; a: number; b: number }
  | { type: "setPicks"; ownerId: number; picks: number[] }
  | ({ type: "saveResults" } & SaveResultsPayload)
  | { type: "reopen" }
  | { type: "updateMatch"; startsAt: string; location: string; city: string }
  | { type: "newMatch"; startsAt: string; location: string; city: string };

export type ActResult = { ok: boolean; error?: string; [k: string]: unknown };
