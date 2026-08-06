import { runMonsterTurn } from './monsters.js';
import { Action, Cell, GameEvent, GameState } from './types.js';
import { canStep, isExitEdge, stepCell } from './walls.js';

function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

function livingMonsterAt(state: GameState, cell: Cell): boolean {
  return state.monsters.some((m) => m.alive && sameCell(m.pos, cell));
}

function trapAt(state: GameState, cell: Cell): boolean {
  return state.traps.some((t) => sameCell(t, cell));
}

/**
 * Resolves the player's chosen action against the current state and returns
 * a NEW state. Never mutates `state`. An illegal move (bumping a wall)
 * consumes no turn: the same state reference is returned unchanged.
 */
export function step(state: GameState, action: Action, events?: GameEvent[]): GameState {
  if (state.status !== 'playing') return state;

  if (action === 'WAIT') {
    return finishTurn({ ...state, turn: state.turn + 1 }, events);
  }

  if (!canStep(state, state.player, action)) {
    return state;
  }

  const exiting = isExitEdge(state, state.player, action);
  const dest = stepCell(state.player, action);

  let next: GameState = { ...state, player: dest, turn: state.turn + 1 };
  events?.push({ type: 'playerMoved', from: state.player, to: dest });

  if (exiting) {
    next.status = 'won';
    events?.push({ type: 'won' });
    return next;
  }

  if (livingMonsterAt(next, dest)) {
    next.status = 'lost';
    next.lossReason = 'caught';
    events?.push({ type: 'caught' });
    return next;
  }

  if (trapAt(next, dest)) {
    next.status = 'lost';
    next.lossReason = 'trap';
    events?.push({ type: 'trapped', at: dest });
    return next;
  }

  if (next.key && sameCell(next.key, dest)) {
    next = { ...next, key: null, hasKey: true };
    events?.push({ type: 'keyTaken', at: dest });
  }

  return finishTurn(next, events);
}

function finishTurn(state: GameState, events?: GameEvent[]): GameState {
  if (state.status !== 'playing') return state;
  return runMonsterTurn(state, events);
}

/** Convenience wrapper for callers (the renderer) that want the event stream. */
export function stepWithEvents(
  state: GameState,
  action: Action,
): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const next = step(state, action, events);
  return { state: next, events };
}
