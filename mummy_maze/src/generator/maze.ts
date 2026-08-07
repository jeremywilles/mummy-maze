import { Cell, DIRS, Dir } from '../core/types.js';
import { createBorderedWalls, inBounds, stepCell } from '../core/walls.js';
import { Rng, randInt, shuffled } from './rng.js';

type Edge = { type: 'v' | 'h'; x: number; y: number };

function getWall(vWalls: boolean[][], hWalls: boolean[][], edge: Edge): boolean {
  return edge.type === 'v' ? vWalls[edge.y]![edge.x]! : hWalls[edge.y]![edge.x]!;
}

function setWall(vWalls: boolean[][], hWalls: boolean[][], edge: Edge, value: boolean): void {
  if (edge.type === 'v') vWalls[edge.y]![edge.x] = value;
  else hWalls[edge.y]![edge.x] = value;
}

/** The single interior edge between `from` and the cell in direction `dir`. */
function edgeBetween(from: Cell, dir: Dir): Edge {
  switch (dir) {
    case 'LEFT':
      return { type: 'v', x: from.x, y: from.y };
    case 'RIGHT':
      return { type: 'v', x: from.x + 1, y: from.y };
    case 'UP':
      return { type: 'h', x: from.x, y: from.y };
    case 'DOWN':
      return { type: 'h', x: from.x, y: from.y + 1 };
  }
}

function allInteriorEdges(size: number): Edge[] {
  const edges: Edge[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 1; x < size; x++) edges.push({ type: 'v', x, y });
  }
  for (let y = 1; y < size; y++) {
    for (let x = 0; x < size; x++) edges.push({ type: 'h', x, y });
  }
  return edges;
}

/**
 * Randomized-DFS spanning tree over the cell grid, then knocks out extra
 * walls until roughly `wallDensity` of interior edges remain walled. A
 * spanning tree alone leaves far fewer walls standing than that (a fully
 * carved maze has no loops), so braiding opens additional edges beyond
 * the tree to reach the target density.
 */
export function carveMaze(
  rng: Rng,
  size: number,
  wallDensity = 0.2,
): { vWalls: boolean[][]; hWalls: boolean[][] } {
  const { vWalls, hWalls } = createBorderedWalls(size);
  for (let y = 0; y < size; y++) {
    for (let x = 1; x < size; x++) vWalls[y]![x] = true;
  }
  for (let y = 1; y < size; y++) {
    for (let x = 0; x < size; x++) hWalls[y]![x] = true;
  }

  const visited: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const start: Cell = { x: randInt(rng, 0, size), y: randInt(rng, 0, size) };
  visited[start.y]![start.x] = true;
  const stack: Cell[] = [start];

  while (stack.length > 0) {
    const cur = stack[stack.length - 1]!;
    const next = shuffled(rng, DIRS)
      .map((dir) => ({ dir, cell: stepCell(cur, dir) }))
      .find(({ cell }) => inBounds(size, cell) && !visited[cell.y]![cell.x]);

    if (!next) {
      stack.pop();
      continue;
    }

    setWall(vWalls, hWalls, edgeBetween(cur, next.dir), false);
    visited[next.cell.y]![next.cell.x] = true;
    stack.push(next.cell);
  }

  const interiorEdges = allInteriorEdges(size);
  const targetWalls = Math.round(interiorEdges.length * wallDensity);
  const stillWalled = shuffled(
    rng,
    interiorEdges.filter((e) => getWall(vWalls, hWalls, e)),
  );

  let wallCount = stillWalled.length;
  for (const edge of stillWalled) {
    if (wallCount <= targetWalls) break;
    setWall(vWalls, hWalls, edge, false);
    wallCount--;
  }

  return { vWalls, hWalls };
}

/** All interior edges currently open — candidates for a gate placement. */
export function openInteriorEdges(
  size: number,
  vWalls: boolean[][],
  hWalls: boolean[][],
): { cell: Cell; dir: Dir }[] {
  const out: { cell: Cell; dir: Dir }[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (x + 1 < size && !vWalls[y]![x + 1]) out.push({ cell: { x, y }, dir: 'RIGHT' });
      if (y + 1 < size && !hWalls[y + 1]![x]) out.push({ cell: { x, y }, dir: 'DOWN' });
    }
  }
  return out;
}
