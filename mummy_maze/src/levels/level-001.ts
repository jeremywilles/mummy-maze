import { LevelDef } from '../core/levels.js';

export const level001: LevelDef = {
  id: 'level-001',
  name: 'First Steps',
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
