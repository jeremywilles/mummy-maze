import { step } from './step.js';
import { Action, GameState } from './types.js';

export type SolveResult =
  | { solvable: true; minMoves: number; solution: Action[] }
  | { solvable: false };

const ACTIONS: Action[] = ['UP', 'DOWN', 'LEFT', 'RIGHT', 'WAIT'];

/**
 * Canonical encoding of a state for the BFS visited-set. Excludes `turn`
 * (every state would otherwise look novel). Monster entries are sorted by
 * (kind, alive, pos) rather than id, since two states are the same game
 * position regardless of which internal id occupies which square.
 */
function encode(state: GameState): string {
  const monsterKey = state.monsters
    .map((m) => `${m.kind}:${m.alive ? 1 : 0}:${m.pos.x},${m.pos.y}`)
    .sort()
    .join('|');
  return `${state.player.x},${state.player.y}|${state.hasKey ? 1 : 0}|${monsterKey}`;
}

/**
 * BFS over the reachable state space. The branching factor is 5 and
 * monsters are deterministic, so this is fast for hand-authored levels.
 * `maxStates` is a defensive cap for pathological/generated mazes.
 */
export function solve(initial: GameState, maxStates = 500_000): SolveResult {
  const queue: { state: GameState; path: Action[] }[] = [{ state: initial, path: [] }];
  const seen = new Set<string>([encode(initial)]);

  let head = 0;
  while (head < queue.length) {
    const { state, path } = queue[head++]!;

    for (const action of ACTIONS) {
      const next = step(state, action);
      if (next === state) continue; // illegal move, consumed no turn

      if (next.status === 'won') {
        return { solvable: true, minMoves: path.length + 1, solution: [...path, action] };
      }
      if (next.status === 'lost') continue;

      const key = encode(next);
      if (seen.has(key)) continue;
      seen.add(key);

      if (queue.length >= maxStates) return { solvable: false };
      queue.push({ state: next, path: [...path, action] });
    }
  }

  return { solvable: false };
}

/** Replays a solution from an initial state, returning the resulting state. */
export function replay(initial: GameState, solution: Action[]): GameState {
  return solution.reduce((s, action) => step(s, action), initial);
}
