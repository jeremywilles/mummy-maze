import { runMonsterTurn } from './monsters.js';
import { Action, Cell, GameState } from './types.js';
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
export function step(state: GameState, action: Action): GameState {
  if (state.status !== 'playing') return state;

  if (action === 'WAIT') {
    return finishTurn({ ...state, turn: state.turn + 1 });
  }

  if (!canStep(state, state.player, action)) {
    return state;
  }

  const exiting = isExitEdge(state, state.player, action);
  const dest = stepCell(state.player, action);

  let next: GameState = { ...state, player: dest, turn: state.turn + 1 };

  if (exiting) {
    next.status = 'won';
    return next;
  }

  if (livingMonsterAt(next, dest)) {
    next.status = 'lost';
    next.lossReason = 'caught';
    return next;
  }

  if (trapAt(next, dest)) {
    next.status = 'lost';
    next.lossReason = 'trap';
    return next;
  }

  if (next.key && sameCell(next.key, dest)) {
    next = { ...next, key: null, hasKey: true };
  }

  return finishTurn(next);
}

function finishTurn(state: GameState): GameState {
  if (state.status !== 'playing') return state;
  return runMonsterTurn(state);
}
