import { type LevelDef, loadLevel } from '../core/levels.js';
import { stepWithEvents } from '../core/step.js';
import type { Action, GameEvent, GameState } from '../core/types.js';

/** One attempt at a level: the current state, undo history, and nothing visual. */
export class GameSession {
  private history: GameState[];
  /** Whether undo was used since the last restart. */
  usedUndo = false;

  constructor(level: LevelDef) {
    this.history = [loadLevel(level)];
  }

  get state(): GameState {
    return this.history[this.history.length - 1]!;
  }

  get canUndo(): boolean {
    return this.history.length > 1 && this.state.status !== 'won';
  }

  /** Takes a turn. Returns its events, or null if the move was illegal and used no turn. */
  act(action: Action): GameEvent[] | null {
    const { state, events } = stepWithEvents(this.state, action);
    if (state === this.state) return null;
    this.history.push(state);
    return events;
  }

  undo(): boolean {
    if (!this.canUndo) return false;
    this.history.pop();
    this.usedUndo = true;
    return true;
  }

  restart(): void {
    this.history.length = 1;
    this.usedUndo = false;
  }
}
