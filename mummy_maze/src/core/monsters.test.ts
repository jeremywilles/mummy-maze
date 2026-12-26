import { describe, expect, it } from 'vitest';
import { room } from '../testing/fixtures.js';
import { loadLevel, type LevelDef } from './levels.js';
import { nextMonsterPos } from './monsters.js';
import { step, stepWithEvents } from './step.js';
import { Monster, MonsterKind } from './types.js';

const baseLevel: Omit<LevelDef, 'monsters'> = {
  id: 'test',
  size: 6,
  walls: { vertical: [], horizontal: [] },
  exit: { cell: [5, 0], dir: 'RIGHT' },
  player: [3, 3],
  traps: [],
};

function levelWith(kind: MonsterKind, pos: [number, number], overrides: Partial<LevelDef> = {}) {
  return loadLevel({ ...baseLevel, monsters: [{ kind, pos }], ...overrides });
}

function monster(kind: MonsterKind, x: number, y: number): Monster {
  return { id: 'm', kind, pos: { x, y }, alive: true };
}

describe('monster AI: single-step evaluation (table-driven)', () => {
  it('white mummy on the same row moves horizontally toward the player', () => {
    const state = levelWith('whiteMummy', [0, 3]); // player at (3,3): same row
    const dest = nextMonsterPos(state, monster('whiteMummy', 0, 3));
    expect(dest).toEqual({ x: 1, y: 3 });
  });

  it('white mummy with a wall on its horizontal path falls through to vertical', () => {
    const state = levelWith('whiteMummy', [0, 0], {
      walls: { vertical: [[1, 0]], horizontal: [] },
    });
    const dest = nextMonsterPos(state, monster('whiteMummy', 0, 0));
    expect(dest).toEqual({ x: 0, y: 1 });
  });

  it('mummy boxed in on both axes stays put', () => {
    const state = levelWith('whiteMummy', [0, 0], {
      walls: { vertical: [[1, 0]], horizontal: [[0, 1]] },
    });
    const dest = nextMonsterPos(state, monster('whiteMummy', 0, 0));
    expect(dest).toEqual({ x: 0, y: 0 });
  });

  it('red mummy in the identical fixture moves vertically instead', () => {
    const state = levelWith('redMummy', [0, 0], {
      walls: { vertical: [[1, 0]], horizontal: [] },
    });
    const dest = nextMonsterPos(state, monster('redMummy', 0, 0));
    // player at (3,3): both axes open for a vertical-priority monster, so it
    // goes down, in contrast to the white mummy's horizontal-first choice.
    expect(dest).toEqual({ x: 0, y: 1 });
  });

  it('horizontal-priority monster prefers horizontal when both axes are open', () => {
    const state = levelWith('whiteScorpion', [0, 0]); // player at (3,3): both dx, dy nonzero
    const dest = nextMonsterPos(state, monster('whiteScorpion', 0, 0));
    expect(dest).toEqual({ x: 1, y: 0 });
  });
});

describe('monster AI: multi-step turns (through step())', () => {
  it('two-step mummy catches a player who is two squares away', () => {
    const state = levelWith('whiteMummy', [1, 3]);
    const next = step(state, 'WAIT');
    expect(next.status).toBe('lost');
    expect(next.lossReason).toBe('caught');
  });

  it('mummy catches the player on its first of two steps and the second never runs', () => {
    const state = levelWith('whiteMummy', [2, 3]); // one square from player at (3,3)
    const next = step(state, 'WAIT');
    expect(next.status).toBe('lost');
    // First step (2,3)->(3,3) is the catch; a phantom second step would move
    // the mummy again even though the game already ended.
    expect(next.monsters[0]!.pos).toEqual({ x: 3, y: 3 });
  });

  it('scorpion takes exactly one step per turn', () => {
    const state = levelWith('whiteScorpion', [0, 3]);
    const next = step(state, 'WAIT');
    expect(next.monsters[0]!.pos).toEqual({ x: 1, y: 3 });
  });
});

describe('monster collisions', () => {
  it('two monsters converging on one square both die and the square becomes clear floor', () => {
    // B is boxed in on its right and bottom edges but open on its left, so
    // it never moves regardless of player position. A walks into it.
    const state = loadLevel({
      ...baseLevel,
      player: [5, 5],
      monsters: [
        { kind: 'whiteScorpion', pos: [2, 0] }, // B
        { kind: 'whiteScorpion', pos: [1, 0] }, // A
      ],
      walls: {
        vertical: [[3, 0]], // right edge of B
        horizontal: [[2, 1]], // bottom edge of B
      },
    });
    const next = step(state, 'WAIT');
    expect(next.monsters.every((m) => !m.alive)).toBe(true);
    expect(next.status).toBe('playing');
  });

  it('monsters walk over traps unharmed', () => {
    const state = loadLevel({
      ...baseLevel,
      player: [0, 3],
      traps: [[1, 3]],
      monsters: [{ kind: 'whiteMummy', pos: [3, 3] }],
    });
    const next = step(state, 'WAIT');
    expect(next.monsters[0]!.alive).toBe(true);
    expect(next.status).toBe('playing');
  });
});

describe('two mummies', () => {
  it('destroy each other when one runs into the other, and report where', () => {
    // The red mummy is stuck above a wall, so the white one runs into it.
    const state = loadLevel(
      room({
        player: [3, 5],
        monsters: [
          { kind: 'redMummy', pos: [3, 2] },
          { kind: 'whiteMummy', pos: [1, 2] },
        ],
        walls: { vertical: [], horizontal: [[3, 3]] },
      }),
    );
    const { state: next, events } = stepWithEvents(state, 'WAIT');
    expect(next.monsters.map((m) => m.alive)).toEqual([false, false]);
    expect(events.at(-1)).toEqual({
      type: 'monstersCollided',
      ids: ['whiteMummy-1', 'redMummy-0'],
      at: { x: 3, y: 2 },
    });
  });

  it('leave a third monster alive and still hunting', () => {
    const state = loadLevel(
      room({
        player: [3, 5],
        monsters: [
          { kind: 'redMummy', pos: [3, 2] },
          { kind: 'whiteMummy', pos: [1, 2] },
          { kind: 'whiteScorpion', pos: [0, 5] },
        ],
        walls: { vertical: [], horizontal: [[3, 3]] },
      }),
    );
    const next = step(state, 'WAIT');
    expect(next.monsters.map((m) => m.alive)).toEqual([false, false, true]);
    expect(next.monsters[2]!.pos).toEqual({ x: 1, y: 5 });
  });

  it('white and red take opposite routes to the same player', () => {
    const from = (kind: MonsterKind) =>
      step(loadLevel(room({ player: [3, 3], monsters: [{ kind, pos: [0, 0] }] })), 'WAIT').monsters[0]!.pos;
    expect(from('whiteMummy')).toEqual({ x: 2, y: 0 });
    expect(from('redMummy')).toEqual({ x: 0, y: 2 });
  });
});
