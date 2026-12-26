/** Best result per level id. Pure data: storage lives in web/storage.ts. */
export type LevelRecord = { bestMoves: number; withoutUndo: boolean };
export type Progress = Readonly<Record<string, LevelRecord>>;

/** How many uncleared chambers are open at once, so one hard level never blocks the climb. */
const OPEN_AHEAD = 3;

export function recordWin(
  progress: Progress,
  id: string,
  moves: number,
  usedUndo: boolean,
): { progress: Progress; newBest: boolean } {
  const prev = progress[id];
  const record: LevelRecord = {
    bestMoves: Math.min(prev?.bestMoves ?? Infinity, moves),
    withoutUndo: (prev?.withoutUndo ?? false) || !usedUndo,
  };
  return {
    progress: { ...progress, [id]: record },
    newBest: prev !== undefined && moves < prev.bestMoves,
  };
}

/** Ids that may be played: every cleared level, plus the next few uncleared ones. */
export function openLevels(ids: readonly string[], progress: Progress): Set<string> {
  const uncleared = ids.filter((id) => !progress[id]).slice(0, OPEN_AHEAD);
  return new Set([...ids.filter((id) => progress[id]), ...uncleared]);
}
