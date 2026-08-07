export type LevelProgress = {
  completed: boolean;
  bestMoves: number | null;
  solvedWithoutUndo: boolean;
};

export type Progress = Record<string, LevelProgress>;

export type Settings = {
  muted: boolean;
  fast: boolean;
};

const PROGRESS_KEY = 'mummy-maze:progress:v1';
const SETTINGS_KEY = 'mummy-maze:settings:v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    // localStorage unavailable (private browsing, quota, etc.) - degrade silently
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore - progress just won't persist this session
  }
}

export function loadProgress(): Progress {
  return readJson(PROGRESS_KEY, {});
}

export function loadSettings(): Settings {
  return readJson(SETTINGS_KEY, { muted: false, fast: false });
}

export function saveSettings(settings: Settings): void {
  writeJson(SETTINGS_KEY, settings);
}

/** Records a win, keeping the best move count and the no-undo flourish once earned. */
export function recordWin(
  progress: Progress,
  levelId: string,
  moves: number,
  usedUndo: boolean,
): { progress: Progress; isNewBest: boolean; firstClear: boolean } {
  const prev = progress[levelId];
  const firstClear = !prev?.completed;
  const isNewBest = prev?.bestMoves == null || moves < prev.bestMoves;
  const bestMoves = prev?.bestMoves == null ? moves : Math.min(prev.bestMoves, moves);
  const solvedWithoutUndo = Boolean(prev?.solvedWithoutUndo) || !usedUndo;

  const next: Progress = { ...progress, [levelId]: { completed: true, bestMoves, solvedWithoutUndo } };
  writeJson(PROGRESS_KEY, next);
  return { progress: next, isNewBest, firstClear };
}
