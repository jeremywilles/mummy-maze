import { LEVELS } from '../campaign/levels.generated.js';
import { openLevels, recordWin } from '../game/progress.js';
import { setMuted } from './audio.js';
import { gameScreen } from './gameScreen.js';
import { mapScreen } from './mapScreen.js';
import { loadProgress, loadSettings, saveProgress, saveSettings, type Settings } from './storage.js';

const app = document.getElementById('app')!;
let progress = loadProgress();
let settings = loadSettings();
let leave: (() => void) | null = null;

setMuted(settings.muted);

function updateSettings(next: Settings): void {
  settings = next;
  saveSettings(settings);
}

/** The URL hash is the only navigation state: a level id, or nothing for the map. */
function route(): void {
  leave?.();
  leave = null;
  const level = LEVELS.find((l) => l.id === location.hash.slice(1));
  const open = settings.openAll || (level && openLevels(LEVELS.map((l) => l.id), progress).has(level.id));

  if (!level || !open) {
    app.replaceChildren(
      mapScreen({
        progress,
        settings,
        onPlay: go,
        onSettings(next) {
          updateSettings(next);
          route();
        },
      }),
    );
    return;
  }

  const { element, destroy } = gameScreen({
    level,
    best: progress[level.id]?.bestMoves,
    settings,
    onSettings: updateSettings,
    onWin(moves, usedUndo) {
      const result = recordWin(progress, level.id, moves, usedUndo);
      progress = result.progress;
      saveProgress(progress);
      return { best: progress[level.id]!.bestMoves, newBest: result.newBest };
    },
    onPlay: go,
    onMap: () => go(''),
  });
  leave = destroy;
  app.replaceChildren(element);
  window.scrollTo(0, 0);
}

function go(id: string): void {
  location.hash = id;
}

window.addEventListener('hashchange', route);
route();
