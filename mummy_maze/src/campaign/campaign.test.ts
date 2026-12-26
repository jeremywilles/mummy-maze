import { describe, expect, it } from 'vitest';
import { loadLevel } from '../core/levels.js';
import { analyze, replay, solve } from '../core/solver.js';
import { generateLevel } from '../generator/generate.js';
import { CHAPTERS } from './chapters.js';
import { LEVELS } from './levels.generated.js';
import { planCampaign } from './plan.js';

describe('campaign', () => {
  it('is in step with the chapter plan', () => {
    expect(LEVELS.map(({ id, chapter, name }) => ({ id, chapter, name }))).toEqual(
      planCampaign().map(({ id, chapter, name }) => ({ id, chapter, name })),
    );
    expect(new Set(LEVELS.map((l) => l.name)).size).toBe(LEVELS.length);
  });

  it('gets harder with every single level', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i]!.difficulty, `${LEVELS[i]!.id} vs ${LEVELS[i - 1]!.id}`).toBeGreaterThan(
        LEVELS[i - 1]!.difficulty,
      );
    }
  });

  it.each(LEVELS)('$id "$name" is solvable, with honest par and difficulty', (level) => {
    const state = loadLevel(level);
    const analysis = analyze(state)!;
    expect(analysis.minMoves).toBe(level.parMoves);
    expect(analysis.difficulty).toBe(level.difficulty);
    expect(replay(state, analysis.solution).status).toBe('won');
  });

  it.each(LEVELS.filter((l) => l.chapter === 'twins' || l.chapter === 'crown'))(
    '$id has at least two mummies, and its best solution blows a pair up',
    (level) => {
      expect(level.monsters.filter((m) => m.kind.endsWith('Mummy')).length).toBeGreaterThanOrEqual(2);
      expect(analyze(loadLevel(level))!.collides).toBe(true);
    },
  );

  it('uses the opposite-moving red mummy for a whole chapter and beyond', () => {
    const withRed = LEVELS.filter((l) => l.monsters.some((m) => m.kind === 'redMummy'));
    expect(withRed.length).toBeGreaterThanOrEqual(25);
    expect(LEVELS.filter((l) => l.chapter === 'red').every((l) => withRed.includes(l))).toBe(true);
  });

  it.each(LEVELS.filter((l) => l.key))('$id cannot be escaped without the key', (level) => {
    expect(solve({ ...loadLevel(level), key: null }).solvable).toBe(false);
  });

  it('stacks into a pyramid: each tier is two chambers shorter', () => {
    const tiers = CHAPTERS.map((c) => c.names.length);
    expect(tiers).toEqual([15, 13, 11, 9, 7, 5]);
  });
});

describe('generateLevel', () => {
  const { request } = planCampaign()[3]!;

  it('is deterministic for a given request', () => {
    expect(generateLevel(request)).toEqual(generateLevel(request));
  });

  it('gives up instead of returning a level that misses the target', () => {
    expect(generateLevel({ ...request, difficulty: [900, 901] }, 1)).toBeNull();
  });
});
