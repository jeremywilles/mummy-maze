import { describe, expect, it } from 'vitest';
import { loadLevel } from './levels.js';
import { canStep } from './walls.js';

const baseLevel = {
  id: 'test',
  size: 4,
  walls: { vertical: [] as [number, number][], horizontal: [] as [number, number][] },
  exit: { cell: [3, 0] as [number, number], dir: 'RIGHT' as const },
  player: [0, 0] as [number, number],
  monsters: [],
  traps: [] as [number, number][],
};

describe('canStep', () => {
  it('blocks movement off the border by default', () => {
    const state = loadLevel(baseLevel);
    expect(canStep(state, { x: 0, y: 0 }, 'LEFT')).toBe(false);
    expect(canStep(state, { x: 0, y: 0 }, 'UP')).toBe(false);
  });

  it('allows movement through open interior edges', () => {
    const state = loadLevel(baseLevel);
    expect(canStep(state, { x: 0, y: 0 }, 'RIGHT')).toBe(true);
    expect(canStep(state, { x: 0, y: 0 }, 'DOWN')).toBe(true);
  });

  it('blocks movement across an authored interior wall from both sides', () => {
    const state = loadLevel({ ...baseLevel, walls: { vertical: [[1, 0]], horizontal: [] } });
    expect(canStep(state, { x: 0, y: 0 }, 'RIGHT')).toBe(false);
    expect(canStep(state, { x: 1, y: 0 }, 'LEFT')).toBe(false);
  });

  it('allows movement through the exit edge even though borders default to walls', () => {
    const state = loadLevel(baseLevel);
    expect(canStep(state, { x: 3, y: 0 }, 'RIGHT')).toBe(true);
  });
});

describe('level validation', () => {
  it('rejects entities on the same square', () => {
    expect(() =>
      loadLevel({
        ...baseLevel,
        monsters: [{ kind: 'whiteMummy', pos: [0, 0] }],
      }),
    ).toThrow();
  });

  it('rejects an exit not on a border edge', () => {
    expect(() =>
      loadLevel({ ...baseLevel, exit: { cell: [1, 1], dir: 'RIGHT' } }),
    ).toThrow();
  });

  it('rejects a gate on a border edge', () => {
    expect(() =>
      loadLevel({
        ...baseLevel,
        key: [1, 1],
        gate: { cell: [3, 0], dir: 'RIGHT' },
      }),
    ).toThrow();
  });

  it('rejects a key without a gate', () => {
    expect(() => loadLevel({ ...baseLevel, key: [1, 1] })).toThrow();
  });

  it('rejects a trap or key that is off the board or on another entity', () => {
    expect(() => loadLevel({ ...baseLevel, traps: [[4, 0]] })).toThrow();
    expect(() => loadLevel({ ...baseLevel, traps: [[0, 0]] })).toThrow();
    expect(() =>
      loadLevel({ ...baseLevel, traps: [[1, 1]], key: [1, 1], gate: { cell: [2, 2], dir: 'RIGHT' } }),
    ).toThrow();
  });
});
