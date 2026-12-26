import { sameCell, stepCell } from './grid.js';
import { runMonsterTurn } from './monsters.js';
import type { Action, GameEvent, GameState } from './types.js';
import { canStep, isExitEdge } from './walls.js';

/**
 * Resolves one turn and returns a new state, never mutating `state`. An
 * illegal move consumes no turn and returns the same reference, so callers can
 * detect it with `===`. Pass `events` to record what happened, in order.
 */
export function step(state: GameState, action: Action, events?: GameEvent[]): GameState {
  if (state.status !== 'playing') return state;

  const turn = state.turn + 1;
  if (action === 'WAIT') return runMonsterTurn({ ...state, turn }, events);
  if (!canStep(state, state.player, action)) return state;

  const to = stepCell(state.player, action);
  const moved: GameState = { ...state, player: to, turn };
  events?.push({ type: 'playerMoved', from: state.player, to });

  if (isExitEdge(state, state.player, action)) {
    events?.push({ type: 'won' });
    return { ...moved, status: 'won' };
  }
  if (state.monsters.some((m) => m.alive && sameCell(m.pos, to))) {
    events?.push({ type: 'caught', at: to });
    return { ...moved, status: 'lost', lossReason: 'caught' };
  }
  if (state.traps.some((t) => sameCell(t, to))) {
    events?.push({ type: 'trapped', at: to });
    return { ...moved, status: 'lost', lossReason: 'trap' };
  }
  if (state.key && sameCell(state.key, to)) {
    events?.push({ type: 'keyTaken', at: to });
    return runMonsterTurn({ ...moved, key: null, hasKey: true }, events);
  }
  return runMonsterTurn(moved, events);
}

/** Convenience wrapper for callers that want the event stream. */
export function stepWithEvents(
  state: GameState,
  action: Action,
): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const next = step(state, action, events);
  return { state: next, events };
}
