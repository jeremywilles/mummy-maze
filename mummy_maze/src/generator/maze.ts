import { DIRS, inBounds, stepCell } from '../core/grid.js';
import type { Cell, Dir, Edge } from '../core/types.js';
import { createWalls, setWall, hasWall } from '../core/walls.js';
import { randElement, randInt, shuffled, type Rng } from './rng.js';

export type Walls = { vWalls: boolean[][]; hWalls: boolean[][] };

/** Every edge between two cells, named once each. */
export function interiorEdges(size: number): Edge[] {
  const edges: Edge[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (x + 1 < size) edges.push({ cell: { x, y }, dir: 'RIGHT' });
      if (y + 1 < size) edges.push({ cell: { x, y }, dir: 'DOWN' });
    }
  }
  return edges;
}

/**
 * Randomized-DFS spanning tree, then opens extra walls until `density` of the
 * interior edges are still walled. A bare spanning tree has no loops, which
 * leaves the player nowhere to dodge.
 */
export function carveMaze(rng: Rng, size: number, density: number): Walls {
  const walls = createWalls(size, true);
  const visited = new Set<number>();
  const id = (c: Cell) => c.y * size + c.x;

  const stack: Cell[] = [{ x: randInt(rng, 0, size), y: randInt(rng, 0, size) }];
  visited.add(id(stack[0]!));
  while (stack.length > 0) {
    const cur = stack[stack.length - 1]!;
    const dir = shuffled(rng, DIRS).find((d) => {
      const next = stepCell(cur, d);
      return inBounds(size, next) && !visited.has(id(next));
    });
    if (!dir) {
      stack.pop();
      continue;
    }
    const next = stepCell(cur, dir);
    setWall(walls, cur, dir, false);
    visited.add(id(next));
    stack.push(next);
  }

  const edges = interiorEdges(size);
  const walled = shuffled(rng, edges.filter((e) => hasWall(walls, e.cell, e.dir)));
  const surplus = walled.length - Math.round(edges.length * density);
  for (const e of walled.slice(0, Math.max(0, surplus))) setWall(walls, e.cell, e.dir, false);
  return walls;
}

/**
 * Walls off a random patch of cells around `start`, leaving exactly one way in,
 * and returns that opening so a gate can be hung on it.
 */
export function sealVault(rng: Rng, walls: Walls, size: number, start: Cell, cells: number): Edge | null {
  const inside = new Map<string, Cell>([[`${start.x},${start.y}`, start]]);
  while (inside.size < cells) {
    const from = randElement(rng, [...inside.values()]);
    const next = stepCell(from, randElement(rng, DIRS));
    if (!inBounds(size, next)) continue;
    // Keep the patch walkable: open the edge we grew across.
    if (!inside.has(`${next.x},${next.y}`)) setWall(walls, from, dirTo(from, next), false);
    inside.set(`${next.x},${next.y}`, next);
  }

  const boundary: Edge[] = [];
  for (const cell of inside.values()) {
    for (const dir of DIRS) {
      const next = stepCell(cell, dir);
      if (inBounds(size, next) && !inside.has(`${next.x},${next.y}`)) boundary.push({ cell, dir });
    }
  }
  if (boundary.length === 0) return null;
  const gate = randElement(rng, boundary);
  for (const e of boundary) setWall(walls, e.cell, e.dir, e !== gate);
  return gate;
}

function dirTo(a: Cell, b: Cell): Dir {
  return DIRS.find((d) => {
    const n = stepCell(a, d);
    return n.x === b.x && n.y === b.y;
  })!;
}
