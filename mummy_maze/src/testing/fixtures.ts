import type { LevelDef } from '../core/levels.js';

/** The three original hand-authored levels, kept as fixed inputs for solver tests. */
export const level001: LevelDef = {
  id: 'level-001',
  size: 6,
  walls: {
    vertical: [
      [2, 1],
      [4, 3],
    ],
    horizontal: [
      [1, 2],
      [3, 4],
    ],
  },
  exit: { cell: [5, 2], dir: 'RIGHT' },
  player: [0, 5],
  monsters: [{ kind: 'whiteMummy', pos: [4, 1] }],
  traps: [[2, 2]],
  parMoves: 9,
};

export const level002: LevelDef = {
  id: 'level-002',
  size: 6,
  walls: {
    vertical: [
      [2, 0],
      [2, 1],
      [4, 2],
      [1, 4],
      [4, 4],
    ],
    horizontal: [
      [3, 1],
      [1, 2],
      [1, 3],
      [4, 3],
    ],
  },
  exit: { cell: [5, 3], dir: 'RIGHT' },
  player: [0, 5],
  monsters: [
    { kind: 'whiteMummy', pos: [5, 0] },
    { kind: 'redScorpion', pos: [1, 1] },
  ],
  traps: [[3, 4]],
  parMoves: 10,
};

export const level003: LevelDef = {
  id: 'level-003',
  size: 6,
  walls: {
    vertical: [
      [3, 0],
      [3, 1],
      [1, 3],
    ],
    horizontal: [
      [2, 1],
      [4, 2],
      [1, 4],
    ],
  },
  exit: { cell: [5, 5], dir: 'DOWN' },
  player: [0, 0],
  monsters: [{ kind: 'redScorpion', pos: [4, 1] }],
  traps: [],
  key: [5, 0],
  gate: { cell: [3, 5], dir: 'RIGHT' },
  parMoves: 13,
};

/** An empty walled room. Override what the test is about. */
export function room(overrides: Partial<LevelDef> = {}): LevelDef {
  return {
    id: 'test',
    size: 6,
    walls: { vertical: [], horizontal: [] },
    exit: { cell: [5, 0], dir: 'RIGHT' },
    player: [0, 0],
    monsters: [],
    traps: [],
    ...overrides,
  };
}
