import { Cell, DELTA, Dir, GameState } from './types.js';

export function stepCell(from: Cell, dir: Dir): Cell {
  const { dx, dy } = DELTA[dir];
  return { x: from.x + dx, y: from.y + dy };
}

function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

export function isExitEdge(state: GameState, from: Cell, dir: Dir): boolean {
  return sameCell(state.exit.cell, from) && state.exit.dir === dir;
}

function isGateEdge(state: GameState, from: Cell, dir: Dir): boolean {
  if (!state.gate) return false;
  // Gate is walkable from either side, so check both the stored cell/dir
  // and the mirrored edge from the far side.
  if (sameCell(state.gate.cell, from) && state.gate.dir === dir) return true;
  const mirrored = mirrorDir(state.gate.dir);
  const farSide = stepCell(state.gate.cell, state.gate.dir);
  return sameCell(farSide, from) && dir === mirrored;
}

function mirrorDir(dir: Dir): Dir {
  switch (dir) {
    case 'UP':
      return 'DOWN';
    case 'DOWN':
      return 'UP';
    case 'LEFT':
      return 'RIGHT';
    case 'RIGHT':
      return 'LEFT';
  }
}

/**
 * Single source of truth for movement. Returns true for stepping through the
 * exit gap (off-grid) — bounds are enforced by walls, not coordinate checks.
 */
export function canStep(state: GameState, from: Cell, dir: Dir): boolean {
  if (isExitEdge(state, from, dir)) return true;
  if (isGateEdge(state, from, dir)) return state.hasKey;

  const { x, y } = from;
  switch (dir) {
    case 'LEFT':
      return !state.vWalls[y]?.[x];
    case 'RIGHT':
      return !state.vWalls[y]?.[x + 1];
    case 'UP':
      return !state.hWalls[y]?.[x];
    case 'DOWN':
      return !state.hWalls[y + 1]?.[x];
  }
}

export function inBounds(size: number, cell: Cell): boolean {
  return cell.x >= 0 && cell.x < size && cell.y >= 0 && cell.y < size;
}

/** Builds an N x N wall grid with every border edge walled and interior open. */
export function createBorderedWalls(size: number): { vWalls: boolean[][]; hWalls: boolean[][] } {
  const vWalls: boolean[][] = [];
  for (let y = 0; y < size; y++) {
    const row: boolean[] = [];
    for (let x = 0; x <= size; x++) {
      row.push(x === 0 || x === size);
    }
    vWalls.push(row);
  }

  const hWalls: boolean[][] = [];
  for (let y = 0; y <= size; y++) {
    const row: boolean[] = [];
    for (let x = 0; x < size; x++) {
      row.push(y === 0 || y === size);
    }
    hWalls.push(row);
  }

  return { vWalls, hWalls };
}
