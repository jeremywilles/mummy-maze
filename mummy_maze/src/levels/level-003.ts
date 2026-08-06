import { LevelDef } from '../core/levels.js';

export const level003: LevelDef = {
  id: 'level-003',
  name: 'Lock and Key',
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
