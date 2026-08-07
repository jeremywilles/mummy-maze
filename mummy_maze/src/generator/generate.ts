import { loadLevel, LevelDef } from '../core/levels.js';
import { solve, SolveResult } from '../core/solver.js';
import { canStep, inBounds, stepCell } from '../core/walls.js';
import { Action, Cell, Dir, DIRS, GameState, MonsterKind } from '../core/types.js';
import { carveMaze, openInteriorEdges } from './maze.js';
import { mulberry32, randElement, randInt, Rng, shuffled } from './rng.js';

export type Difficulty = 'easy' | 'medium' | 'hard';

type Band = {
  minMoves: [number, number];
  monsterCount: number;
  monsterKinds: MonsterKind[];
  trapCount: number;
  keyGate: boolean;
};

const ALL_KINDS: MonsterKind[] = ['whiteMummy', 'redMummy', 'whiteScorpion', 'redScorpion'];

const BANDS: Record<Difficulty, Band> = {
  easy: { minMoves: [6, 12], monsterCount: 1, monsterKinds: ALL_KINDS, trapCount: 0, keyGate: false },
  medium: {
    minMoves: [12, 20],
    monsterCount: 2,
    monsterKinds: ALL_KINDS,
    trapCount: 1,
    keyGate: false,
  },
  hard: {
    minMoves: [20, Infinity],
    monsterCount: 3,
    monsterKinds: ALL_KINDS,
    trapCount: 1,
    keyGate: true,
  },
};

export type GeneratedLevel = { level: LevelDef; seed: number; minMoves: number };

function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

/** Minimal scratch GameState so we can reuse core's canStep for BFS placement. */
function scratchState(
  size: number,
  vWalls: boolean[][],
  hWalls: boolean[][],
  exit: GameState['exit'],
): GameState {
  return {
    size,
    vWalls,
    hWalls,
    exit,
    player: { x: 0, y: 0 },
    monsters: [],
    traps: [],
    key: null,
    gate: null,
    hasKey: false,
    status: 'playing',
    turn: 0,
  };
}

function bfsDistances(state: GameState, from: Cell): number[][] {
  const { size } = state;
  const dist: number[][] = Array.from({ length: size }, () => Array(size).fill(-1));
  dist[from.y]![from.x] = 0;
  const queue: Cell[] = [from];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++]!;
    for (const dir of DIRS) {
      if (!canStep(state, cur, dir)) continue;
      const next = stepCell(cur, dir);
      if (!inBounds(size, next) || dist[next.y]![next.x] !== -1) continue;
      dist[next.y]![next.x] = dist[cur.y]![cur.x]! + 1;
      queue.push(next);
    }
  }
  return dist;
}

function randomBorderExit(rng: Rng, size: number): { cell: Cell; dir: Dir } {
  const side = randElement(rng, ['top', 'bottom', 'left', 'right'] as const);
  const pos = randInt(rng, 0, size);
  switch (side) {
    case 'top':
      return { cell: { x: pos, y: 0 }, dir: 'UP' };
    case 'bottom':
      return { cell: { x: pos, y: size - 1 }, dir: 'DOWN' };
    case 'left':
      return { cell: { x: 0, y: pos }, dir: 'LEFT' };
    case 'right':
      return { cell: { x: size - 1, y: pos }, dir: 'RIGHT' };
  }
}

function pickPlayerFarFromExit(rng: Rng, state: GameState, exitCell: Cell): Cell {
  const dist = bfsDistances(state, exitCell);
  const size = state.size;
  const candidates: { cell: Cell; d: number }[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (dist[y]![x]! >= 0) candidates.push({ cell: { x, y }, d: dist[y]![x]! });
    }
  }
  const maxDist = Math.max(...candidates.map((c) => c.d));
  const threshold = Math.max(1, Math.floor(maxDist * 0.6));
  const far = candidates.filter((c) => c.d >= threshold);
  return randElement(rng, far).cell;
}

function pickCellsExcluding(rng: Rng, size: number, count: number, taken: Cell[]): Cell[] {
  const all: Cell[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!taken.some((t) => sameCell(t, { x, y }))) all.push({ x, y });
    }
  }
  return shuffled(rng, all).slice(0, count);
}

function hasWaitOrReversal(solution: Action[]): boolean {
  if (solution.includes('WAIT')) return true;
  const opposite: Partial<Record<Dir, Dir>> = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };
  for (let i = 0; i < solution.length - 1; i++) {
    const a = solution[i]!;
    const b = solution[i + 1]!;
    if (a !== 'WAIT' && b !== 'WAIT' && opposite[a as Dir] === b) return true;
  }
  return false;
}

function buildCandidate(rng: Rng, difficulty: Difficulty, size: number, id: string): LevelDef {
  const band = BANDS[difficulty];
  const { vWalls, hWalls } = carveMaze(rng, size);
  const exit = randomBorderExit(rng, size);
  const wallState = scratchState(size, vWalls, hWalls, exit);

  const player = pickPlayerFarFromExit(rng, wallState, exit.cell);
  const taken = [player, exit.cell];

  const monsterCells = pickCellsExcluding(rng, size, band.monsterCount, taken);
  const monsters = monsterCells.map((pos) => ({
    kind: randElement(rng, band.monsterKinds),
    pos: [pos.x, pos.y] as [number, number],
  }));
  taken.push(...monsterCells);

  const trapCells = pickCellsExcluding(rng, size, band.trapCount, taken);
  taken.push(...trapCells);

  let key: [number, number] | null = null;
  let gate: { cell: [number, number]; dir: Dir } | null = null;
  if (band.keyGate) {
    const [keyCell] = pickCellsExcluding(rng, size, 1, taken);
    const candidates = openInteriorEdges(size, vWalls, hWalls);
    if (keyCell && candidates.length > 0) {
      key = [keyCell.x, keyCell.y];
      taken.push(keyCell);
      const chosen = randElement(rng, candidates);
      gate = { cell: [chosen.cell.x, chosen.cell.y], dir: chosen.dir };
    }
  }

  return {
    id,
    name: id,
    size,
    walls: wallsToSparse(size, vWalls, hWalls),
    exit: { cell: [exit.cell.x, exit.cell.y], dir: exit.dir },
    player: [player.x, player.y],
    monsters,
    traps: trapCells.map((c) => [c.x, c.y] as [number, number]),
    key,
    gate,
  };
}

/**
 * loadLevel() rebuilds interior walls from sparse lists (authoring-friendly)
 * starting from an all-open interior — border edges are always walled by
 * default regardless of the list, so only interior `true` edges need to be
 * recorded here. This is what makes the returned LevelDef self-contained:
 * anyone loading it via the normal loadLevel() path gets the exact maze
 * that was actually solved during generation.
 */
function wallsToSparse(size: number, vWalls: boolean[][], hWalls: boolean[][]): LevelDef['walls'] {
  const vertical: [number, number][] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 1; x < size; x++) {
      if (vWalls[y]![x]) vertical.push([x, y]);
    }
  }
  const horizontal: [number, number][] = [];
  for (let y = 1; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (hWalls[y]![x]) horizontal.push([x, y]);
    }
  }
  return { vertical, horizontal };
}

export function generateLevel(
  seed: number,
  difficulty: Difficulty,
  size = 6,
  maxAttempts = 800,
  minMovesOverride?: [number, number],
): GeneratedLevel {
  const [lo, hi] = minMovesOverride ?? BANDS[difficulty].minMoves;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const attemptSeed = seed + attempt * 104729;
    const rng = mulberry32(attemptSeed);
    const def = buildCandidate(rng, difficulty, size, `gen-${seed}-${attempt}`);

    let state: GameState;
    try {
      state = loadLevel(def);
    } catch {
      continue; // invalid placement (overlap etc.) - retry
    }

    const result: SolveResult = solve(state);
    if (!result.solvable) continue;
    if (result.minMoves < lo || result.minMoves > hi) continue;
    if (!hasWaitOrReversal(result.solution)) continue;

    return {
      level: { ...def, parMoves: result.minMoves },
      seed: attemptSeed,
      minMoves: result.minMoves,
    };
  }

  throw new Error(
    `Could not generate a solvable ${difficulty} level for seed ${seed} in ${maxAttempts} attempts`,
  );
}
