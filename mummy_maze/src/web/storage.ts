import type { Progress } from '../game/progress.js';

export type Settings = { muted: boolean; fast: boolean; openAll: boolean };

/** v2: the campaign was rebuilt, so v1 results refer to levels that no longer exist. */
const PROGRESS_KEY = 'mummy-maze:progress:v2';
const SETTINGS_KEY = 'mummy-maze:settings:v2';

const DEFAULT_SETTINGS: Settings = { muted: false, fast: false, openAll: false };

/** Storage can be blocked or full. The game stays playable, it just won't remember. */
function read<T extends object>(key: string, fallback: T): T {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return value && typeof value === 'object' ? { ...fallback, ...value } : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: object): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // See above.
  }
}

export const loadProgress = (): Progress => read<Progress>(PROGRESS_KEY, {});
export const saveProgress = (progress: Progress): void => write(PROGRESS_KEY, progress);
export const loadSettings = (): Settings => read(SETTINGS_KEY, DEFAULT_SETTINGS);
export const saveSettings = (settings: Settings): void => write(SETTINGS_KEY, settings);
