import type { Action, Cell, Dir } from './types.js';

export const DIRS: readonly Dir[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];

export const ACTIONS: readonly Action[] = [...DIRS, 'WAIT'];

export const DELTA: Record<Dir, Cell> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

export const OPPOSITE: Record<Dir, Dir> = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };

export function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

export function stepCell(from: Cell, dir: Dir): Cell {
  const d = DELTA[dir];
  return { x: from.x + d.x, y: from.y + d.y };
}

export function inBounds(size: number, cell: Cell): boolean {
  return cell.x >= 0 && cell.x < size && cell.y >= 0 && cell.y < size;
}

/** Direction of travel between two cells, by the larger axis. Null when they are the same cell. */
export function dirBetween(from: Cell, to: Cell): Dir | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'RIGHT' : 'LEFT';
  return dy > 0 ? 'DOWN' : 'UP';
}
