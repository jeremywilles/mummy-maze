import { DIRS, inBounds, OPPOSITE, sameCell, stepCell } from '../core/grid.js';
import { type LevelDef, LevelValidationError, loadLevel } from '../core/levels.js';
import { analyze, type Analysis, solve } from '../core/solver.js';
import type { Action, Cell, Dir, GameState, MonsterKind } from '../core/types.js';
import { hasWall, isGateEdge, setWall } from '../core/walls.js';
import { carveMaze, interiorEdges, sealVault, type Walls } from './maze.js';
import { mulberry32, randElement, randInt, type Rng } from './rng.js';

/** What a level must contain, and how hard it must be. */
export type LevelRequest = {
  seed: number;
  size: number;
  monsters: readonly MonsterKind[];
  traps: number;
  /** Seal the exit in a vault that only the key opens. */
  vault: boolean;
  /** The shortest solution must make two monsters collide. */
  collision: boolean;
  /** Accept difficulty in [min, max). */
  difficulty: readonly [min: number, max: number];
};

export type GeneratedLevel = { def: LevelDef; analysis: Analysis };

type Blueprint = {
  size: number;
  walls: Walls;
  exit: { cell: Cell; dir: Dir };
  player: Cell;
  monsters: { kind: MonsterKind; pos: Cell }[];
  traps: Cell[];
  key: Cell | null;
  gate: { cell: Cell; dir: Dir } | null;
};

const MAX_STATES = 20_000;
const DENSITY: readonly [number, number] = [0.16, 0.34];
const CLIMB_STEPS = 260;

/**
 * Hill-climbs from random mazes toward the requested difficulty: propose one
 * small edit, keep it if the solver says the level moved closer to the target.
 * Plain rejection sampling almost never finds the harder levels.
 * Deterministic for a given request.
 */
export function generateLevel(request: LevelRequest, maxRestarts = 60): GeneratedLevel | null {
  const rng = mulberry32(request.seed);
  for (let restart = 0; restart < maxRestarts; restart++) {
    const found = climb(rng, request);
    if (found) return found;
  }
  return null;
}

function climb(rng: Rng, request: LevelRequest): GeneratedLevel | null {
  let current = randomBlueprint(rng, request);
  let score = evaluate(current, request);
  for (let tries = 0; !score.analysis && tries < 400; tries++) {
    current = randomBlueprint(rng, request);
    score = evaluate(current, request);
  }

  for (let i = 0; i < CLIMB_STEPS && score.analysis; i++) {
    if (score.gap === 0) {
      const def = toLevelDef(current);
      if (everythingMatters(def, score.analysis)) return { def, analysis: score.analysis };
    }
    const next = mutate(rng, current);
    const nextScore = evaluate(next, request);
    if (nextScore.gap <= score.gap) {
      current = next;
      score = nextScore;
    }
  }
  return null;
}

/** `gap` is 0 when every requirement is met, and grows the further off the level is. */
function evaluate(bp: Blueprint, request: LevelRequest): { gap: number; analysis: Analysis | null } {
  const failed = { gap: Infinity, analysis: null };
  let state: GameState;
  try {
    state = loadLevel(toLevelDef(bp));
  } catch (e) {
    if (e instanceof LevelValidationError) return failed;
    throw e;
  }
  if (!fullyConnected(state)) return failed;
  const analysis = analyze(state, MAX_STATES);
  if (!analysis) return failed;

  const [min, max] = request.difficulty;
  const { difficulty } = analysis;
  let gap = difficulty < min ? min - difficulty : difficulty >= max ? difficulty - max + 1 : 0;
  if (request.collision && !analysis.collides) gap += 12;
  if (request.vault && solve({ ...state, key: null }).solvable) gap += 12;
  gap += 2 * Math.max(0, min * 0.4 - analysis.minMoves);
  gap += 4 * Math.max(0, idleMoves(analysis.solution) - analysis.minMoves * 0.3);
  return { gap, analysis };
}

/** Moves that only pass time: waiting, or stepping straight back. Too many make a dull solution. */
export function idleMoves(solution: readonly Action[]): number {
  return solution.filter((a, i) => {
    const prev = solution[i - 1];
    return a === 'WAIT' || (prev !== undefined && prev !== 'WAIT' && OPPOSITE[prev] === a);
  }).length;
}

/** Rejects decoration: taking away any one monster or trap must change the puzzle. */
function everythingMatters(def: LevelDef, full: Analysis): boolean {
  const changes = (without: LevelDef) => {
    const a = analyze(loadLevel(without), MAX_STATES);
    return !a || a.minMoves !== full.minMoves || a.fatalChoices !== full.fatalChoices;
  };
  const drop = <T>(items: T[], i: number) => items.filter((_, k) => k !== i);
  return (
    def.monsters.every((_, i) => changes({ ...def, monsters: drop(def.monsters, i) })) &&
    def.traps.every((_, i) => changes({ ...def, traps: drop(def.traps, i) }))
  );
}

function fullyConnected(state: GameState): boolean {
  const seen = new Set([0]);
  const queue: Cell[] = [{ x: 0, y: 0 }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head]!;
    for (const dir of DIRS) {
      const next = stepCell(cur, dir);
      const id = next.y * state.size + next.x;
      if (!inBounds(state.size, next) || seen.has(id)) continue;
      if (hasWall(state, cur, dir) && !isGateEdge(state.gate, cur, dir)) continue;
      seen.add(id);
      queue.push(next);
    }
  }
  return seen.size === state.size * state.size;
}

function randomCell(rng: Rng, size: number): Cell {
  return { x: randInt(rng, 0, size), y: randInt(rng, 0, size) };
}

function randomExit(rng: Rng, size: number): { cell: Cell; dir: Dir } {
  const at = randInt(rng, 0, size);
  const dir = randElement(rng, DIRS);
  switch (dir) {
    case 'UP':
      return { cell: { x: at, y: 0 }, dir };
    case 'DOWN':
      return { cell: { x: at, y: size - 1 }, dir };
    case 'LEFT':
      return { cell: { x: 0, y: at }, dir };
    case 'RIGHT':
      return { cell: { x: size - 1, y: at }, dir };
  }
}

function randomBlueprint(rng: Rng, { size, monsters, traps, vault }: LevelRequest): Blueprint {
  const walls = carveMaze(rng, size, 0.18 + rng() * 0.12);
  const exit = randomExit(rng, size);
  const taken: Cell[] = [exit.cell];
  const place = (): Cell => {
    let cell = randomCell(rng, size);
    while (taken.some((t) => sameCell(t, cell))) cell = randomCell(rng, size);
    taken.push(cell);
    return cell;
  };
  const gate = vault ? sealVault(rng, walls, size, exit.cell, randInt(rng, 2, size + 3)) : null;
  return {
    size,
    walls,
    exit,
    player: place(),
    monsters: monsters.map((kind) => ({ kind, pos: place() })),
    traps: Array.from({ length: traps }, place),
    key: gate ? place() : null,
    gate,
  };
}

function mutate(rng: Rng, bp: Blueprint): Blueprint {
  const next = structuredClone(bp);
  const edges = interiorEdges(bp.size);
  const walled = edges.filter((e) => hasWall(bp.walls, e.cell, e.dir));
  const open = edges.filter(
    (e) => !hasWall(bp.walls, e.cell, e.dir) && !isGateEdge(bp.gate, e.cell, e.dir),
  );
  const flip = (from: typeof edges, value: boolean) => {
    if (from.length === 0) return;
    const e = randElement(rng, from);
    setWall(next.walls, e.cell, e.dir, value);
  };

  const roll = rng();
  if (roll < 0.35) {
    flip(walled, false);
    flip(open, true);
  } else if (roll < 0.45) {
    if (walled.length > edges.length * DENSITY[0]) flip(walled, false);
  } else if (roll < 0.55) {
    if (walled.length < edges.length * DENSITY[1]) flip(open, true);
  } else if (roll < 0.65) {
    next.player = randomCell(rng, bp.size);
  } else if (roll < 0.7 && !bp.gate) {
    next.exit = randomExit(rng, bp.size);
  } else {
    const movable: Cell[] = [...next.monsters.map((m) => m.pos), ...next.traps];
    if (next.key) movable.push(next.key);
    if (movable.length > 0) Object.assign(randElement(rng, movable), randomCell(rng, bp.size));
  }
  return next;
}

/** Interior walls are stored sparsely, which keeps a LevelDef self-contained. */
function toLevelDef(bp: Blueprint): LevelDef {
  const pair = (c: Cell): [number, number] => [c.x, c.y];
  const vertical: [number, number][] = [];
  const horizontal: [number, number][] = [];
  for (const { cell, dir } of interiorEdges(bp.size)) {
    if (!hasWall(bp.walls, cell, dir)) continue;
    if (dir === 'RIGHT') vertical.push([cell.x + 1, cell.y]);
    else horizontal.push([cell.x, cell.y + 1]);
  }
  return {
    id: 'generated',
    size: bp.size,
    walls: { vertical, horizontal },
    exit: { cell: pair(bp.exit.cell), dir: bp.exit.dir },
    player: pair(bp.player),
    monsters: bp.monsters.map(({ kind, pos }) => ({ kind, pos: pair(pos) })),
    traps: bp.traps.map(pair),
    key: bp.key && pair(bp.key),
    gate: bp.gate && { cell: pair(bp.gate.cell), dir: bp.gate.dir },
  };
}
