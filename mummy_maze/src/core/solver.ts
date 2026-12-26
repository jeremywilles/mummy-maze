import { ACTIONS, inBounds, sameCell, stepCell, DIRS } from './grid.js';
import { step } from './step.js';
import type { Action, Cell, GameState } from './types.js';
import { canStep } from './walls.js';

export type SolveResult =
  | { solvable: true; minMoves: number; solution: Action[] }
  | { solvable: false };

export type Analysis = {
  minMoves: number;
  solution: Action[];
  /** Solution moves that gain no ground toward the goal: waiting, or walking away to bait. */
  baits: number;
  /** Legal alternatives along the solution that lose outright or make the level unwinnable. */
  fatalChoices: number;
  /** Whether monsters collide along the solution. */
  collides: boolean;
  /** Single number used to order the campaign: see `rate`. */
  difficulty: number;
};

/**
 * Canonical encoding for the visited set. Excludes `turn`, or every state would
 * look novel. Monster order is kept because it is turn order, and dead monsters
 * drop their position because it no longer affects play.
 */
function encode(s: GameState): string {
  let key = `${s.player.x},${s.player.y},${s.hasKey ? 1 : 0}`;
  for (const m of s.monsters) key += m.alive ? `|${m.pos.x},${m.pos.y}` : '|x';
  return key;
}

const DEFAULT_MAX_STATES = 500_000;

/** Shortest solution by breadth-first search over reachable states. */
export function solve(initial: GameState, maxStates = DEFAULT_MAX_STATES): SolveResult {
  type Node = { state: GameState; parent: Node | null; action: Action | null };
  const queue: Node[] = [{ state: initial, parent: null, action: null }];
  const seen = new Set([encode(initial)]);

  for (let head = 0; head < queue.length; head++) {
    const node = queue[head]!;
    for (const action of ACTIONS) {
      const next = step(node.state, action);
      if (next === node.state || next.status === 'lost') continue;

      if (next.status === 'won') {
        const solution = [action];
        for (let n: Node = node; n.parent; n = n.parent) solution.push(n.action!);
        solution.reverse();
        return { solvable: true, minMoves: solution.length, solution };
      }

      const key = encode(next);
      if (seen.has(key)) continue;
      if (seen.size >= maxStates) return { solvable: false };
      seen.add(key);
      queue.push({ state: next, parent: node, action });
    }
  }
  return { solvable: false };
}

/** Replays actions from a state. */
export function replay(initial: GameState, actions: readonly Action[]): GameState {
  return actions.reduce<GameState>((s, action) => step(s, action), initial);
}

/**
 * Maps the whole reachable state space, then measures how hard the shortest
 * solution is to find. Returns null when the level cannot be solved.
 */
export function analyze(initial: GameState, maxStates = DEFAULT_MAX_STATES): Analysis | null {
  const WON = -1;
  const LOST = -2;
  const states: GameState[] = [initial];
  const index = new Map([[encode(initial), 0]]);
  const edges: { action: Action; to: number }[][] = [];
  const parents: number[][] = [[]];
  const wins: number[] = [];

  for (let i = 0; i < states.length; i++) {
    const out: { action: Action; to: number }[] = [];
    for (const action of ACTIONS) {
      const next = step(states[i]!, action);
      if (next === states[i]) continue;
      if (next.status === 'won') {
        out.push({ action, to: WON });
        wins.push(i);
      } else if (next.status === 'lost') {
        out.push({ action, to: LOST });
      } else {
        const key = encode(next);
        let to = index.get(key);
        if (to === undefined) {
          if (states.length >= maxStates) return null;
          to = states.length;
          index.set(key, to);
          states.push(next);
          parents.push([]);
        }
        parents[to]!.push(i);
        out.push({ action, to });
      }
    }
    edges.push(out);
  }

  const movesToWin = new Array<number>(states.length).fill(Infinity);
  const queue: number[] = [];
  for (const i of wins) {
    movesToWin[i] = 1;
    queue.push(i);
  }
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head]!;
    for (const p of parents[i]!) {
      if (movesToWin[p] !== Infinity) continue;
      movesToWin[p] = movesToWin[i]! + 1;
      queue.push(p);
    }
  }
  if (movesToWin[0] === Infinity) return null;

  const remaining = (to: number) => (to === WON ? 0 : to === LOST ? Infinity : movesToWin[to]!);
  const solution: Action[] = [];
  let baits = 0;
  let fatalChoices = 0;
  let collides = false;

  for (let at = 0; at !== WON; ) {
    const state = states[at]!;
    const best = edges[at]!.find((e) => remaining(e.to) === movesToWin[at]! - 1)!;
    fatalChoices += edges[at]!.filter((e) => remaining(e.to) === Infinity).length;
    solution.push(best.action);
    if (best.to !== WON) {
      const next = states[best.to]!;
      const tookKey = next.hasKey && !state.hasKey;
      if (!tookKey && walkDistance(next) >= walkDistance(state)) baits++;
      if (next.monsters.some((m, k) => !m.alive && state.monsters[k]!.alive)) collides = true;
    }
    at = best.to;
  }

  return {
    minMoves: solution.length,
    solution,
    baits,
    fatalChoices,
    collides,
    difficulty: rate(solution.length, baits, fatalChoices),
  };
}

/**
 * Length counts, but counter-intuitive moves count triple (once as a move, twice
 * as a bait). Fatal choices weigh half, or short dangerous levels would outrank
 * long subtle ones.
 */
function rate(minMoves: number, baits: number, fatalChoices: number): number {
  return minMoves + 2 * baits + fatalChoices / 2;
}

/**
 * Steps to the exit with the monsters taken away. Detours to the key first when
 * the gate leaves no other way through.
 */
export function walkDistance(state: GameState): number {
  const direct = walk(state, state.player, state.exit.cell);
  if (direct !== Infinity) return direct + 1;
  if (!state.key) return Infinity;
  const opened: GameState = { ...state, hasKey: true, key: null };
  return walk(state, state.player, state.key) + walk(opened, state.key, state.exit.cell) + 1;
}

function walk(state: GameState, from: Cell, goal: Cell): number {
  const dist = new Map([[from.y * state.size + from.x, 0]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head]!;
    const d = dist.get(cur.y * state.size + cur.x)!;
    if (sameCell(cur, goal)) return d;
    for (const dir of DIRS) {
      const next = stepCell(cur, dir);
      const id = next.y * state.size + next.x;
      if (!inBounds(state.size, next) || dist.has(id) || !canStep(state, cur, dir)) continue;
      if (state.traps.some((t) => sameCell(t, next))) continue;
      dist.set(id, d + 1);
      queue.push(next);
    }
  }
  return Infinity;
}
