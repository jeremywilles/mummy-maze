import { describe, expect, it } from 'vitest';
import { loadLevel } from './levels.js';
import { step } from './step.js';
import { GameState } from './types.js';

function freeze(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state));
}

const baseLevel = {
  id: 'test',
  name: 'test',
  size: 4,
  walls: { vertical: [] as [number, number][], horizontal: [] as [number, number][] },
  exit: { cell: [3, 0] as [number, number], dir: 'RIGHT' as const },
  player: [0, 0] as [number, number],
  monsters: [],
  traps: [] as [number, number][],
};

describe('player movement', () => {
  it('moves into an open cell and advances the turn', () => {
    const state = loadLevel(baseLevel);
    const next = step(state, 'RIGHT');
    expect(next.player).toEqual({ x: 1, y: 0 });
    expect(next.turn).toBe(1);
  });

  it('bumping a wall does not advance the turn or change state', () => {
    const state = loadLevel({
      ...baseLevel,
      walls: { vertical: [[1, 0]], horizontal: [] },
    });
    const next = step(state, 'RIGHT');
    expect(next).toBe(state);
    expect(next.turn).toBe(0);
  });

  it('WAIT always advances the turn', () => {
    const state = loadLevel(baseLevel);
    const next = step(state, 'WAIT');
    expect(next.player).toEqual(state.player);
    expect(next.turn).toBe(1);
  });

  it('walking through the exit edge wins', () => {
    const state = loadLevel({ ...baseLevel, player: [3, 0] });
    const next = step(state, 'RIGHT');
    expect(next.status).toBe('won');
  });

  it('stepping onto a trap kills the player', () => {
    const state = loadLevel({ ...baseLevel, traps: [[1, 0]] });
    const next = step(state, 'RIGHT');
    expect(next.status).toBe('lost');
    expect(next.lossReason).toBe('trap');
  });

  it('stepping onto a living monster kills the player', () => {
    const state = loadLevel({
      ...baseLevel,
      monsters: [{ kind: 'whiteMummy', pos: [1, 0] }],
    });
    const next = step(state, 'RIGHT');
    expect(next.status).toBe('lost');
    expect(next.lossReason).toBe('caught');
  });

  it('collecting the key opens the gate', () => {
    // player (0,0) -> key at (1,0) -> gate edge between (2,0) and (3,0).
    const state = loadLevel({
      ...baseLevel,
      key: [1, 0],
      gate: { cell: [2, 0], dir: 'RIGHT' },
    });
    expect(state.hasKey).toBe(false);

    let s = step(state, 'RIGHT'); // picks up key
    expect(s.hasKey).toBe(true);
    expect(s.key).toBeNull();

    s = step(s, 'RIGHT'); // (1,0) -> (2,0), no edge crossed yet
    expect(s.player).toEqual({ x: 2, y: 0 });

    s = step(s, 'RIGHT'); // crosses the now-open gate edge
    expect(s.status).toBe('playing');
    expect(s.player).toEqual({ x: 3, y: 0 });
  });

  it('gate blocks movement before the key is collected', () => {
    const state = loadLevel({
      ...baseLevel,
      player: [1, 0],
      key: [0, 0],
      gate: { cell: [1, 0], dir: 'RIGHT' },
    });
    const next = step(state, 'RIGHT');
    expect(next).toBe(state);
  });

  it('once status is not playing, step() is a no-op', () => {
    const state = loadLevel({ ...baseLevel, player: [3, 0] });
    const won = step(state, 'RIGHT');
    expect(won.status).toBe('won');
    const after = step(won, 'LEFT');
    expect(after).toBe(won);
  });

  it('step() never mutates its input', () => {
    const state = loadLevel(baseLevel);
    const before = freeze(state);
    step(state, 'RIGHT');
    expect(state).toEqual(before);
  });
});
