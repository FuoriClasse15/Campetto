// MVP +1, miglior gol +2, gol clamoroso sbagliato -1, rigore sbagliato -2.
export function finalScore(r: { rating: number; mvp: boolean; bestGoal: boolean; missedGoal: boolean; missedPenalty: boolean }) {
  return r.rating + (r.mvp ? 1 : 0) + (r.bestGoal ? 2 : 0) - (r.missedGoal ? 1 : 0) - (r.missedPenalty ? 2 : 0);
}
