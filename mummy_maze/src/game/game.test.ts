import { describe, expect, it } from 'vitest';
import { room } from '../testing/fixtures.js';
import { openLevels, recordWin, type Progress } from './progress.js';
import { GameSession } from './session.js';

describe('GameSession', () => {
  it('returns null for an illegal move and keeps the state', () => {
    const session = new GameSession(room());
    const before = session.state;
    expect(session.act('LEFT')).toBeNull();
    expect(session.state).toBe(before);
    expect(session.canUndo).toBe(false);
  });

  it('undoes one turn at a time and remembers that undo was used', () => {
    const session = new GameSession(room());
    session.act('RIGHT');
    session.act('RIGHT');
    expect(session.undo()).toBe(true);
    expect(session.state.player).toEqual({ x: 1, y: 0 });
    expect(session.usedUndo).toBe(true);
    expect(session.undo()).toBe(true);
    expect(session.undo()).toBe(false);
  });

  it('can undo a loss but not a win', () => {
    const lost = new GameSession(room({ traps: [[1, 0]] }));
    lost.act('RIGHT');
    expect(lost.state.status).toBe('lost');
    expect(lost.undo()).toBe(true);
    expect(lost.state.status).toBe('playing');

    const won = new GameSession(room({ player: [5, 0] }));
    won.act('RIGHT');
    expect(won.state.status).toBe('won');
    expect(won.undo()).toBe(false);
  });

  it('restart returns to the first state and forgives undo', () => {
    const session = new GameSession(room());
    session.act('RIGHT');
    session.undo();
    session.act('DOWN');
    session.restart();
    expect(session.state.turn).toBe(0);
    expect(session.usedUndo).toBe(false);
  });
});

describe('progress', () => {
  it('keeps the best score and the no-undo mark once earned', () => {
    let p: Progress = {};
    ({ progress: p } = recordWin(p, 'a', 12, false));
    const worse = recordWin(p, 'a', 15, true);
    expect(worse).toEqual({ progress: { a: { bestMoves: 12, withoutUndo: true } }, newBest: false });
    expect(recordWin(p, 'a', 10, true).newBest).toBe(true);
  });

  it('opens cleared levels plus the next three uncleared ones', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    expect([...openLevels(ids, {})]).toEqual(['a', 'b', 'c']);
    const cleared: Progress = { b: { bestMoves: 1, withoutUndo: true } };
    expect([...openLevels(ids, cleared)].sort()).toEqual(['a', 'b', 'c', 'd']);
  });
});
