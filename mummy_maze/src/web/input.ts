import { DIRS, sameCell, stepCell } from '../core/grid.js';
import type { Action, Cell } from '../core/types.js';

export type Command = Action | 'UNDO' | 'RESTART' | 'NEXT' | 'MAP';

const KEYS: Record<string, Command> = {
  arrowup: 'UP',
  w: 'UP',
  arrowdown: 'DOWN',
  s: 'DOWN',
  arrowleft: 'LEFT',
  a: 'LEFT',
  arrowright: 'RIGHT',
  d: 'RIGHT',
  ' ': 'WAIT',
  '.': 'WAIT',
  z: 'UNDO',
  r: 'RESTART',
  enter: 'NEXT',
  escape: 'MAP',
};

/** Returns a function that detaches the listener. */
export function listenForKeys(onCommand: (command: Command) => void): () => void {
  const handler = (e: KeyboardEvent) => {
    const command = KEYS[e.key.toLowerCase()];
    // Ctrl+Z is undo too, but leave the browser's other shortcuts alone.
    if (!command || e.altKey || e.metaKey || (e.ctrlKey && command !== 'UNDO')) return;
    // Space and Enter belong to whichever button has focus.
    if ((e.key === ' ' || e.key === 'Enter') && e.target instanceof HTMLButtonElement) return;
    e.preventDefault();
    onCommand(command);
  };
  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}

const SWIPE_PX = 24;

/** Swipe anywhere on the board, or tap a square next to the explorer. Tap the explorer to wait. */
export function listenForTouch(
  canvas: HTMLCanvasElement,
  cellAt: (clientX: number, clientY: number) => Cell,
  player: () => Cell,
  onAction: (action: Action) => void,
): void {
  let start: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    start = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointercancel', () => (start = null));
  canvas.addEventListener('pointerup', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.hypot(dx, dy) >= SWIPE_PX) {
      onAction(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : dy > 0 ? 'DOWN' : 'UP');
      return;
    }
    const tapped = cellAt(e.clientX, e.clientY);
    const from = player();
    if (sameCell(tapped, from)) onAction('WAIT');
    const dir = DIRS.find((d) => sameCell(stepCell(from, d), tapped));
    if (dir) onAction(dir);
  });
}
