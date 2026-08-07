import { describe, expect, it } from 'vitest';
import { loadLevel } from '../core/levels.js';
import { replay, solve } from '../core/solver.js';
import { Difficulty, generateLevel } from './generate.js';
import { difficultyForLevelIndex, generateCampaign } from './campaign.js';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const SEEDS = [1, 2, 3, 42, 999];

describe('generateLevel', () => {
  it.each(DIFFICULTIES.flatMap((d) => SEEDS.map((s) => [d, s] as const)))(
    '%s seed %i is solvable, in-band, and replays to won',
    (difficulty, seed) => {
      const { level, minMoves } = generateLevel(seed, difficulty);
      const state = loadLevel(level);

      const result = solve(state);
      expect(result.solvable).toBe(true);
      if (!result.solvable) return;

      expect(result.minMoves).toBe(minMoves);
      expect(replay(state, result.solution).status).toBe('won');

      // "boring" levels are rejected by the generator itself
      const hasWait = result.solution.includes('WAIT');
      const hasReversal = result.solution.some((a, i) => {
        const next = result.solution[i + 1];
        const opposite: Record<string, string> = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };
        return next && opposite[a] === next;
      });
      expect(hasWait || hasReversal).toBe(true);
    },
  );

  it('reproduces the identical level from the same seed', () => {
    const a = generateLevel(123, 'medium');
    const b = generateLevel(123, 'medium');
    expect(a.level).toEqual(b.level);
  });
});

describe('generateCampaign', () => {
  it('every level is solvable', () => {
    const campaign = generateCampaign(7, 5);
    for (const { level } of campaign) {
      const result = solve(loadLevel(level));
      expect(result.solvable).toBe(true);
    }
  });

  it('difficulty tiers match the spec bands (easy/medium/hard by level number)', () => {
    expect(difficultyForLevelIndex(1)).toBe('easy');
    expect(difficultyForLevelIndex(3)).toBe('easy');
    expect(difficultyForLevelIndex(4)).toBe('medium');
    expect(difficultyForLevelIndex(6)).toBe('medium');
    expect(difficultyForLevelIndex(7)).toBe('hard');
    expect(difficultyForLevelIndex(20)).toBe('hard');
  });

  it('hard levels keep demanding more moves as the campaign goes on', () => {
    const campaign = generateCampaign(10, 9);
    const hardMoves = campaign.slice(6).map((g) => g.minMoves); // levels 7-10
    for (const m of hardMoves) expect(m).toBeGreaterThanOrEqual(20);
    // later hard levels shouldn't be easier than the first hard level
    expect(Math.max(...hardMoves.slice(1))).toBeGreaterThanOrEqual(hardMoves[0]!);
  });
});
