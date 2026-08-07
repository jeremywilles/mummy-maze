import { generateLevel, GeneratedLevel, Difficulty } from './generate.js';

/** Levels 1-3 easy, 4-6 medium, 7+ hard — matches the spec's difficulty bands. */
export function difficultyForLevelIndex(levelNumber: number): Difficulty {
  if (levelNumber <= 3) return 'easy';
  if (levelNumber <= 6) return 'medium';
  return 'hard';
}

/**
 * Hard's band is spec'd as "20+" with no ceiling, so difficulty would
 * otherwise plateau once a campaign runs past level 7. Push the floor up
 * further for each level beyond that so hard levels keep getting harder.
 */
function minMovesFloor(levelNumber: number, difficulty: Difficulty): number | undefined {
  if (difficulty !== 'hard') return undefined;
  const stepsIntoHard = Math.max(0, levelNumber - 7);
  return 20 + stepsIntoHard * 2;
}

/** A bigger board gives a long solution more room to exist without forcing rarer mazes. */
function boardSizeFor(levelNumber: number, baseSize: number): number {
  const stepsIntoHard = Math.max(0, levelNumber - 7);
  return Math.min(10, baseSize + Math.floor(stepsIntoHard / 2));
}

/**
 * Random generation can't always hit a very high minMoves floor within a
 * reasonable attempt budget — retries with more attempts, then relaxes the
 * floor a bit at a time, so a campaign never fails to produce a level.
 */
function generateWithFallback(
  seed: number,
  difficulty: Difficulty,
  size: number,
  floor: number | undefined,
): GeneratedLevel {
  const attemptBudgets = [400, 1500];
  for (const maxAttempts of attemptBudgets) {
    try {
      return generateLevel(seed, difficulty, size, maxAttempts, floor ? [floor, Infinity] : undefined);
    } catch {
      // try the next, larger attempt budget before relaxing the target
    }
  }
  if (floor === undefined) {
    throw new Error(`Could not generate a solvable ${difficulty} level for seed ${seed}`);
  }
  const relaxedFloor = Math.max(20, floor - 3);
  if (relaxedFloor === floor) {
    throw new Error(`Could not generate a solvable ${difficulty} level for seed ${seed}`);
  }
  return generateWithFallback(seed, difficulty, size, relaxedFloor);
}

/** A deterministic, increasingly difficult sequence of levels from one seed. */
export function generateCampaign(count: number, startSeed = 1, baseSize = 6): GeneratedLevel[] {
  const levels: GeneratedLevel[] = [];
  for (let levelNumber = 1; levelNumber <= count; levelNumber++) {
    const difficulty = difficultyForLevelIndex(levelNumber);
    const size = boardSizeFor(levelNumber, baseSize);
    const generated = generateWithFallback(
      startSeed * 1_000_003 + levelNumber,
      difficulty,
      size,
      minMovesFloor(levelNumber, difficulty),
    );
    generated.level.id = `campaign-${String(levelNumber).padStart(2, '0')}`;
    generated.level.name = `Level ${levelNumber}`;
    levels.push(generated);
  }
  return levels;
}
