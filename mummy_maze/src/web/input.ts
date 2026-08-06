import { Action, Cell } from '../core/types.js';

const KEY_MAP: Record<string, Action> = {
  ArrowUp: 'UP',
  w: 'UP',
  W: 'UP',
  ArrowDown: 'DOWN',
  s: 'DOWN',
  S: 'DOWN',
  ArrowLeft: 'LEFT',
  a: 'LEFT',
  A: 'LEFT',
  ArrowRight: 'RIGHT',
  d: 'RIGHT',
  D: 'RIGHT',
  ' ': 'WAIT',
  '.': 'WAIT',
};

export type MetaAction = 'UNDO' | 'RESTART';

export function attachKeyboardInput(
  onAction: (action: Action) => void,
  onMeta: (action: MetaAction) => void,
): () => void {
  function handler(e: KeyboardEvent): void {
    if (e.key === 'z' || e.key === 'Z') {
      onMeta('UNDO');
      e.preventDefault();
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      onMeta('RESTART');
      e.preventDefault();
      return;
    }
    const action = KEY_MAP[e.key];
    if (action) {
      onAction(action);
      e.preventDefault();
    }
  }

  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}

const SWIPE_THRESHOLD_PX = 24;

/** Swipe anywhere to move; tap the player to wait; tap an adjacent cell to move. */
export function attachTouchInput(
  canvas: HTMLCanvasElement,
  cellSize: number,
  getPlayerPos: () => Cell,
  onAction: (action: Action) => void,
): () => void {
  let startX = 0;
  let startY = 0;

  function pointerDown(e: PointerEvent): void {
    startX = e.clientX;
    startY = e.clientY;
  }

  function pointerUp(e: PointerEvent): void {
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.hypot(dx, dy) >= SWIPE_THRESHOLD_PX) {
      onAction(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : dy > 0 ? 'DOWN' : 'UP');
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cellX = Math.floor(((e.clientX - rect.left) * scaleX) / cellSize);
    const cellY = Math.floor(((e.clientY - rect.top) * scaleY) / cellSize);
    const player = getPlayerPos();

    if (cellX === player.x && cellY === player.y) {
      onAction('WAIT');
      return;
    }
    const ddx = cellX - player.x;
    const ddy = cellY - player.y;
    if (Math.abs(ddx) + Math.abs(ddy) !== 1) return; // only adjacent taps move

    if (ddx === 1) onAction('RIGHT');
    else if (ddx === -1) onAction('LEFT');
    else if (ddy === 1) onAction('DOWN');
    else if (ddy === -1) onAction('UP');
  }

  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointerup', pointerUp);
  return () => {
    canvas.removeEventListener('pointerdown', pointerDown);
    canvas.removeEventListener('pointerup', pointerUp);
  };
}
