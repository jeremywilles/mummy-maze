import { generateCampaign } from '../generator/campaign.js';
import { loadLevel, LevelDef } from '../core/levels.js';
import { stepWithEvents } from '../core/step.js';
import { Action, GameState } from '../core/types.js';
import { level001 } from '../levels/level-001.js';
import { level002 } from '../levels/level-002.js';
import { level003 } from '../levels/level-003.js';
import { playEvents } from './animator.js';
import { setMuted } from './audio.js';
import { render } from './canvasRenderer.js';
import { attachKeyboardInput, attachTouchInput, MetaAction } from './input.js';
import { loadProgress, loadSettings, Progress, recordWin, saveSettings } from './persistence.js';

const HAND_AUTHORED_LEVELS: LevelDef[] = [level001, level002, level003];
const CAMPAIGN_LENGTH = 10;
const CAMPAIGN_SEED = 1;
const CELL_SIZE = 72;
const NORMAL_STEP_MS = 150;
const FAST_STEP_MS = 60;

const LEVELS: LevelDef[] = [...HAND_AUTHORED_LEVELS];

const app = document.getElementById('app')!;
app.innerHTML = `
  <h1>Mummy Maze</h1>
  <div class="toolbar">
    <label>Level
      <select id="level-select"></select>
    </label>
    <span class="hint" id="gen-status">Generating campaign&hellip;</span>
    <label><input type="checkbox" id="fast-toggle" /> Fast</label>
    <label><input type="checkbox" id="mute-toggle" /> Mute</label>
    <button id="undo-btn">Undo (Z)</button>
    <button id="restart-btn">Restart (R)</button>
  </div>
  <canvas id="board"></canvas>
  <div class="status" id="status"></div>
  <div class="hint">Arrows / WASD move &middot; Space or . waits &middot; Z undoes &middot; R restarts &middot; swipe or tap an adjacent cell on touch</div>
`;

const levelSelect = document.getElementById('level-select') as HTMLSelectElement;
const genStatus = document.getElementById('gen-status') as HTMLSpanElement;
const fastToggle = document.getElementById('fast-toggle') as HTMLInputElement;
const muteToggle = document.getElementById('mute-toggle') as HTMLInputElement;
const undoBtn = document.getElementById('undo-btn') as HTMLButtonElement;
const restartBtn = document.getElementById('restart-btn') as HTMLButtonElement;
const canvas = document.getElementById('board') as HTMLCanvasElement;
const statusEl = document.getElementById('status') as HTMLDivElement;
const ctx = canvas.getContext('2d')!;

const settings = loadSettings();
fastToggle.checked = settings.fast;
muteToggle.checked = settings.muted;
setMuted(settings.muted);

fastToggle.addEventListener('change', () =>
  saveSettings({ muted: muteToggle.checked, fast: fastToggle.checked }),
);
muteToggle.addEventListener('change', () => {
  setMuted(muteToggle.checked);
  saveSettings({ muted: muteToggle.checked, fast: fastToggle.checked });
});

let progress: Progress = loadProgress();

function optionLabel(def: LevelDef): string {
  const par = def.parMoves ? ` (par ${def.parMoves})` : '';
  const prog = progress[def.id];
  if (!prog?.completed) return `${def.name}${par}`;
  const best = prog.bestMoves != null ? `, best ${prog.bestMoves}` : '';
  const flourish = prog.solvedWithoutUndo ? ' ★' : '';
  return `✓ ${def.name}${par}${best}${flourish}`;
}

const optionsById = new Map<string, HTMLOptionElement>();

function refreshOptionLabel(id: string): void {
  const def = LEVELS.find((l) => l.id === id);
  const opt = optionsById.get(id);
  if (def && opt) opt.textContent = optionLabel(def);
}

const handAuthoredGroup = document.createElement('optgroup');
handAuthoredGroup.label = 'Hand-authored';
levelSelect.appendChild(handAuthoredGroup);

for (const def of HAND_AUTHORED_LEVELS) {
  const opt = document.createElement('option');
  opt.value = def.id;
  opt.textContent = optionLabel(def);
  handAuthoredGroup.appendChild(opt);
  optionsById.set(def.id, opt);
}

// Generation is a synchronous CPU-bound BFS-per-attempt search (~1s for ten
// levels); deferring it lets the hand-authored levels render and become
// playable immediately instead of blocking first paint.
setTimeout(() => {
  const campaignGroup = document.createElement('optgroup');
  campaignGroup.label = 'Campaign (generated, increasing difficulty)';
  levelSelect.appendChild(campaignGroup);

  for (const { level } of generateCampaign(CAMPAIGN_LENGTH, CAMPAIGN_SEED)) {
    LEVELS.push(level);
    const opt = document.createElement('option');
    opt.value = level.id;
    opt.textContent = optionLabel(level);
    campaignGroup.appendChild(opt);
    optionsById.set(level.id, opt);
  }
  genStatus.remove();
}, 0);

let levelDef: LevelDef = LEVELS[0]!;
let initial: GameState = loadLevel(levelDef);
let current: GameState = initial;
let history: GameState[] = [current];
let animating = false;
let bufferedAction: Action | null = null;
let usedUndoThisAttempt = false;
let winFlourish = '';

function stepDurationMs(): number {
  return fastToggle.checked ? FAST_STEP_MS : NORMAL_STEP_MS;
}

function sizeCanvas(): void {
  const px = levelDef.size * CELL_SIZE;
  canvas.width = px;
  canvas.height = px;
}

function updateStatus(): void {
  statusEl.classList.remove('won', 'lost');
  if (current.status === 'won') {
    statusEl.textContent = `Escaped in ${current.turn} turns!${winFlourish}`;
    statusEl.classList.add('won');
  } else if (current.status === 'lost') {
    statusEl.textContent = current.lossReason === 'trap' ? 'Caught in a trap.' : 'Caught by a monster.';
    statusEl.classList.add('lost');
  } else {
    statusEl.textContent = `Turn ${current.turn}${current.hasKey ? ' — key in hand' : ''}`;
  }
}

function draw(): void {
  render(ctx, current, CELL_SIZE);
  updateStatus();
}

async function handleAction(action: Action): Promise<void> {
  if (current.status !== 'playing') return;

  if (animating) {
    bufferedAction = action;
    return;
  }

  const { state: next, events } = stepWithEvents(current, action);
  if (next === current) return; // illegal move: no turn consumed, nothing to animate

  animating = true;
  const base = current;
  await playEvents(ctx, CELL_SIZE, base, events, stepDurationMs);
  current = next;
  history.push(current);

  if (current.status === 'won') {
    const result = recordWin(progress, levelDef.id, current.turn, usedUndoThisAttempt);
    progress = result.progress;
    const { isNewBest, firstClear } = result;
    refreshOptionLabel(levelDef.id);

    const notes: string[] = [];
    if (levelDef.parMoves != null) {
      notes.push(current.turn <= levelDef.parMoves ? 'within par' : `par ${levelDef.parMoves}`);
    }
    if (isNewBest && !firstClear) notes.push('new best');
    if (!usedUndoThisAttempt) notes.push('no undo used');
    winFlourish = notes.length ? ` — ${notes.join(', ')}` : '';
  }

  draw();
  animating = false;

  if (bufferedAction) {
    const buffered = bufferedAction;
    bufferedAction = null;
    void handleAction(buffered);
  }
}

function undo(): void {
  if (animating || history.length <= 1) return;
  usedUndoThisAttempt = true;
  history.pop();
  current = history[history.length - 1]!;
  draw();
}

function restart(): void {
  if (animating) return;
  current = initial;
  history = [current];
  usedUndoThisAttempt = false;
  winFlourish = '';
  draw();
}

function loadSelectedLevel(): void {
  const def = LEVELS.find((l) => l.id === levelSelect.value) ?? LEVELS[0]!;
  levelDef = def;
  initial = loadLevel(def);
  current = initial;
  history = [current];
  animating = false;
  bufferedAction = null;
  usedUndoThisAttempt = false;
  winFlourish = '';
  sizeCanvas();
  draw();
}

levelSelect.addEventListener('change', loadSelectedLevel);
undoBtn.addEventListener('click', undo);
restartBtn.addEventListener('click', restart);

attachKeyboardInput(
  (action) => void handleAction(action),
  (meta: MetaAction) => (meta === 'UNDO' ? undo() : restart()),
);
attachTouchInput(canvas, CELL_SIZE, () => current.player, (action) => void handleAction(action));

sizeCanvas();
draw();
