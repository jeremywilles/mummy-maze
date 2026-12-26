import { describe, expect, it } from 'vitest';
import { level001, level002, level003, room } from '../testing/fixtures.js';
import { loadLevel, type LevelDef } from './levels.js';
import { analyze, replay, solve } from './solver.js';

const levels: LevelDef[] = [level001, level002, level003];

describe('solve', () => {
  it.each(levels)('$id is solvable and matches its authored parMoves', (def) => {
    const state = loadLevel(def);
    const result = solve(state);
    expect(result.solvable).toBe(true);
    if (result.solvable) {
      expect(result.minMoves).toBe(def.parMoves);
    }
  });

  it.each(levels)('replaying $id\'s solution from the initial state reaches won', (def) => {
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

describe('analyze', () => {
  it.each(levels)('agrees with solve on $id and returns a winning solution', (def) => {
    const state = loadLevel(def);
    const analysis = analyze(state)!;
    expect(analysis.minMoves).toBe(def.parMoves);
    expect(replay(state, analysis.solution).status).toBe('won');
  });

  it('returns null for an unsolvable level', () => {
    const state = loadLevel(room({ size: 3, exit: { cell: [2, 0], dir: 'RIGHT' }, monsters: [{ kind: 'whiteMummy', pos: [1, 0] }] }));
    expect(analyze(state)).toBeNull();
  });

  it('finds no baits or fatal choices in an empty room', () => {
    expect(analyze(loadLevel(room()))).toMatchObject({ minMoves: 6, baits: 0, fatalChoices: 0, difficulty: 6 });
  });
});
