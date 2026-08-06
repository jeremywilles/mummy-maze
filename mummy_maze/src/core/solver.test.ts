import { describe, expect, it } from 'vitest';
import { loadLevel, LevelDef } from './levels.js';
import { level001 } from '../levels/level-001.js';
import { level002 } from '../levels/level-002.js';
import { level003 } from '../levels/level-003.js';
import { replay, solve } from './solver.js';

const levels: LevelDef[] = [level001, level002, level003];

describe('solve', () => {
  it.each(levels)('$name is solvable and matches its authored parMoves', (def) => {
    const state = loadLevel(def);
    const result = solve(state);
    expect(result.solvable).toBe(true);
    if (result.solvable) {
      expect(result.minMoves).toBe(def.parMoves);
    }
  });

  it.each(levels)('replaying $name\'s solution from the initial state reaches won', (def) => {
    const state = loadLevel(def);
    const result = solve(state);
    expect(result.solvable).toBe(true);
    if (result.solvable) {
      const final = replay(state, result.solution);
      expect(final.status).toBe('won');
    }
  });

  it('reports unsolvable for a level with no escape (mummy on the only path)', () => {
    const state = loadLevel({
      id: 'trap',
      name: 'trap',
      size: 3,
      walls: { vertical: [], horizontal: [] },
      exit: { cell: [2, 0], dir: 'RIGHT' },
      player: [0, 0],
      monsters: [{ kind: 'whiteMummy', pos: [1, 0] }],
      traps: [],
    });
    expect(solve(state)).toEqual({ solvable: false });
  });
});
