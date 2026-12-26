import type { LevelDef } from '../core/levels.js';
import type { LevelRequest } from '../generator/generate.js';
import { CHAPTERS } from './chapters.js';

/** One level as stored in levels.generated.ts. */
export type CampaignLevel = LevelDef & {
  chapter: string;
  name: string;
  parMoves: number;
  difficulty: number;
};

export type PlannedLevel = { id: string; chapter: string; name: string; request: LevelRequest };

const CAMPAIGN_SEED = 20_020;

/**
 * One request per chamber. Each accepts difficulties from its own target up to
 * the next chamber's target, so the windows never overlap. That makes every
 * level harder than the one before it by construction, and lets the build
 * generate them in parallel.
 */
export function planCampaign(): PlannedLevel[] {
  const slots = CHAPTERS.flatMap((chapter) => {
    const [first, last] = chapter.difficulty;
    const step = (last - first) / (chapter.names.length - 1);
    return chapter.names.map((name, i) => ({ chapter, name, i, target: first + step * i }));
  });
  return slots.map(({ chapter, name, i, target }, n) => ({
    id: `${chapter.id}-${String(i + 1).padStart(2, '0')}`,
    chapter: chapter.id,
    name,
    request: {
      ...chapter.spec(i),
      seed: CAMPAIGN_SEED + n * 7919,
      difficulty: [target, slots[n + 1]?.target ?? target + 3],
    },
  }));
}
