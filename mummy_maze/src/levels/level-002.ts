import { LevelDef } from '../core/levels.js';

export const level002: LevelDef = {
  id: 'level-002',
  name: 'Two of a Kind',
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
