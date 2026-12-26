import { inBounds, OPPOSITE, sameCell, stepCell } from './grid.js';
import type { Cell, Dir, Edge, GameState } from './types.js';

type Walls = Pick<GameState, 'vWalls' | 'hWalls'>;

/** Array slot holding the wall on the `dir` side of `cell`. */
export function wallSlot(cell: Cell, dir: Dir): { axis: 'v' | 'h'; x: number; y: number } {
  switch (dir) {
    case 'LEFT':
      return { axis: 'v', x: cell.x, y: cell.y };
    case 'RIGHT':
      return { axis: 'v', x: cell.x + 1, y: cell.y };
    case 'UP':
      return { axis: 'h', x: cell.x, y: cell.y };
    case 'DOWN':
      return { axis: 'h', x: cell.x, y: cell.y + 1 };
  }
}

export function hasWall(walls: Walls, cell: Cell, dir: Dir): boolean {
  const { axis, x, y } = wallSlot(cell, dir);
  return Boolean((axis === 'v' ? walls.vWalls : walls.hWalls)[y]?.[x]);
}

export function setWall(walls: Walls, cell: Cell, dir: Dir, value: boolean): void {
  const { axis, x, y } = wallSlot(cell, dir);
  (axis === 'v' ? walls.vWalls : walls.hWalls)[y]![x] = value;
}

export function isExitEdge(state: Pick<GameState, 'exit'>, from: Cell, dir: Dir): boolean {
  return state.exit.dir === dir && sameCell(state.exit.cell, from);
}

/** True when (from, dir) names the gate's edge from either side. */
export function isGateEdge(gate: Edge | null, from: Cell, dir: Dir): boolean {
  if (!gate) return false;
  if (gate.dir === dir) return sameCell(gate.cell, from);
  return gate.dir === OPPOSITE[dir] && sameCell(gate.cell, stepCell(from, dir));
}

export function isBorderEdge(size: number, { cell, dir }: Edge): boolean {
  return inBounds(size, cell) && !inBounds(size, stepCell(cell, dir));
}

/**
 * Single source of truth for movement. Returns true for stepping through the
 * exit gap, whose far side is off the grid.
 */
export function canStep(state: GameState, from: Cell, dir: Dir): boolean {
  if (isExitEdge(state, from, dir)) return true;
  if (isGateEdge(state.gate, from, dir)) return state.hasKey;
  return !hasWall(state, from, dir);
}

/** A size x size wall grid with the border walled and the interior set to `interior`. */
export function createWalls(size: number, interior = false): Walls {
  const grid = (rows: number, cols: number, border: (x: number, y: number) => boolean) =>
    Array.from({ length: rows }, (_, y) =>
      Array.from({ length: cols }, (_, x) => border(x, y) || interior),
    );
  return {
    vWalls: grid(size, size + 1, (x) => x === 0 || x === size),
    hWalls: grid(size + 1, size, (_, y) => y === 0 || y === size),
  };
}
