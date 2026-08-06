import { describe, expect, it } from 'vitest';
import { loadLevel } from './levels.js';
import { stepWithEvents } from './step.js';

describe('stepWithEvents', () => {
  it('emits playerMoved then monsterMoved in order', () => {
    const state = loadLevel({
      id: 't',
      name: 't',
      size: 6,
      walls: { vertical: [], horizontal: [] },
      exit: { cell: [5, 0], dir: 'RIGHT' },
      player: [0, 3],
      monsters: [{ kind: 'whiteScorpion', pos: [5, 3] }],
      traps: [],
    });
    const { events } = stepWithEvents(state, 'RIGHT');
    expect(events[0]).toMatchObject({ type: 'playerMoved', from: { x: 0, y: 3 }, to: { x: 1, y: 3 } });
    expect(events[1]).toMatchObject({ type: 'monsterMoved', from: { x: 5, y: 3 }, to: { x: 4, y: 3 } });
  });

  it('emits caught after the catching step and abandons the mummy\'s second step', () => {
    const state = loadLevel({
      id: 't',
      name: 't',
      size: 6,
      walls: { vertical: [], horizontal: [] },
      exit: { cell: [5, 0], dir: 'RIGHT' },
      player: [1, 0],
      monsters: [{ kind: 'whiteMummy', pos: [0, 0] }],
      traps: [],
    });
    const { events } = stepWithEvents(state, 'WAIT');
    expect(events).toEqual([
      { type: 'monsterMoved', id: 'whiteMummy-0', from: { x: 0, y: 0 }, to: { x: 1, y: 0 } },
      { type: 'caught' },
    ]);
  });

  it('emits keyTaken and won for those transitions', () => {
    const keyState = loadLevel({
      id: 't',
      name: 't',
      size: 4,
      walls: { vertical: [], horizontal: [] },
      exit: { cell: [3, 0], dir: 'RIGHT' },
      player: [0, 0],
      monsters: [],
      traps: [],
      key: [1, 0],
      gate: { cell: [2, 0], dir: 'RIGHT' },
    });
    const { events } = stepWithEvents(keyState, 'RIGHT');
    expect(events).toEqual([
      { type: 'playerMoved', from: { x: 0, y: 0 }, to: { x: 1, y: 0 } },
      { type: 'keyTaken', at: { x: 1, y: 0 } },
    ]);

    const winState = loadLevel({
      id: 't2',
      name: 't2',
      size: 4,
      walls: { vertical: [], horizontal: [] },
      exit: { cell: [3, 0], dir: 'RIGHT' },
      player: [3, 0],
      monsters: [],
      traps: [],
    });
    const { events: winEvents } = stepWithEvents(winState, 'RIGHT');
    expect(winEvents).toEqual([
      { type: 'playerMoved', from: { x: 3, y: 0 }, to: { x: 4, y: 0 } },
      { type: 'won' },
    ]);
  });
});
