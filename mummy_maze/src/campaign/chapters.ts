import type { LevelRequest } from '../generator/generate.js';
import type { MonsterKind } from '../core/types.js';

/** The generator settings for one chamber, minus what the build derives (seed, difficulty). */
type ChamberSpec = Omit<LevelRequest, 'seed' | 'difficulty'>;

export type Chapter = {
  id: string;
  title: string;
  /** Shown once, on the chapter's first chamber: the idea this chapter is built on. */
  lesson: string;
  /** Difficulty of the first and last chamber. Chapters must not overlap. */
  difficulty: readonly [first: number, last: number];
  names: readonly string[];
  spec: (index: number) => ChamberSpec;
};

const W: MonsterKind = 'whiteMummy';
const R: MonsterKind = 'redMummy';
const S: MonsterKind = 'whiteScorpion';
const Q: MonsterKind = 'redScorpion';

const cycle = <T>(items: readonly T[], i: number): T => items[i % items.length]!;

/**
 * The campaign, bottom tier first. Tiers shrink by two chambers each, so the
 * level map stacks into a stepped pyramid.
 */
export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'court',
    title: 'The Outer Court',
    lesson:
      'You take one step, then the white mummy takes two. It always chases you sideways first, then up and down, and it never plans around a wall.',
    difficulty: [8, 24],
    names: [
      'First Steps', 'Loose Sand', 'The Short Wall', 'Cold Torch', 'Doorstep',
      'Mind the Floor', 'Dead Corner', 'Patience', 'The Long Hall', 'Dust and Linen',
      'Sidelong', 'Broken Column', 'Blind Turn', 'Two for One', 'The Inner Door',
    ],
    spec: (i) => ({
      size: i < 8 ? 6 : 7,
      monsters: [W],
      traps: i < 5 ? 0 : i < 11 ? 1 : 2,
      vault: false,
      collision: false,
    }),
  },
  {
    id: 'red',
    title: 'The Red Halls',
    lesson:
      'The red mummy moves the opposite way: up and down first, sideways second. A wall that holds a white mummy will not hold this one.',
    difficulty: [25.5, 38],
    names: [
      'Red Linen', 'Upside Down', 'Ochre', 'The Tall Room', 'Plumb Line',
      'Falling Stone', 'Ember Walk', 'The Well', 'Rust', 'Under the Lintel',
      'Drop Shaft', 'Bloodstone', 'The Red Door',
    ],
    spec: (i) => ({
      size: i < 7 ? 7 : 8,
      monsters: [R],
      traps: i < 3 ? 0 : i < 8 ? 1 : 2,
      vault: false,
      collision: false,
    }),
  },
  {
    id: 'twins',
    title: 'The Twin Tombs',
    lesson:
      'Two mummies hunt you here. Lure one into the other and both are blown to dust.',
    difficulty: [39.5, 50],
    names: [
      'Brothers', 'Head On', 'Crossed Paths', 'The Quarrel', 'Powder Room',
      'Mirror Hall', 'Matched Pair', 'Short Fuse', 'Old Rivals', 'Double Burial',
      'Ashes to Ashes',
    ],
    spec: (i) => ({
      size: i < 5 ? 7 : 8,
      monsters: cycle([[W, R], [W, W], [R, R]], i),
      traps: i < 4 ? 0 : 1,
      vault: false,
      collision: true,
    }),
  },
  {
    id: 'nest',
    title: 'The Scorpion Nest',
    lesson:
      'Scorpions take only one step a turn. White ones go sideways first and red ones go up and down first, like the mummies. They explode like them too.',
    difficulty: [51.5, 60],
    names: [
      'Small Feet', 'Pincer', 'The Sting', 'Slow Poison', 'Under the Stones',
      'Hatchlings', 'Barbed Hall', 'Venom', 'The Brood',
    ],
    spec: (i) => ({
      size: 8,
      monsters: cycle([[W, Q], [R, S], [W, R, S]], i),
      traps: 1,
      vault: false,
      collision: false,
    }),
  },
  {
    id: 'vaults',
    title: 'The Locked Vaults',
    lesson:
      'The exit is sealed behind a gate. Take the golden ankh to raise it. Until then the gate stops the monsters as well as you.',
    difficulty: [61.5, 69],
    names: [
      'Golden Ankh', 'The Portcullis', 'Behind Bars', "Thief's Errand", 'The Treasury',
      'Keyholder', 'The Last Lock',
    ],
    spec: (i) => ({
      size: 8,
      monsters: cycle([[W, S], [R, Q], [W, R]], i),
      traps: 1,
      vault: true,
      collision: false,
    }),
  },
  {
    id: 'crown',
    title: "The Pharaoh's Crown",
    lesson: 'Everything the tomb has, all at once. The daylight above you is real.',
    difficulty: [71, 80],
    names: ['The Procession', 'Court of Bones', 'Jackal Gate', 'The Burial King', 'Daylight'],
    spec: (i) => ({
      size: 9,
      monsters: cycle([[W, R, S], [W, R, Q]], i),
      traps: 2,
      vault: true,
      collision: true,
    }),
  },
];
