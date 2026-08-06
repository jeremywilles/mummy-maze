import { Cell, GameEvent, GameState, Monster, MonsterKind } from './types.js';
import { canStep, inBounds, stepCell } from './walls.js';

const STEPS_PER_TURN: Record<MonsterKind, number> = {
  whiteMummy: 2,
  redMummy: 2,
  whiteScorpion: 1,
  redScorpion: 1,
};

const PRIORITY_AXIS: Record<MonsterKind, 'horizontal' | 'vertical'> = {
  whiteMummy: 'horizontal',
  redMummy: 'vertical',
  whiteScorpion: 'horizontal',
  redScorpion: 'vertical',
};

function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

function sign(n: number): number {
  return n > 0 ? 1 : n < 0 ? -1 : 0;
}

/**
 * One greedy, one-step-blind evaluation against the player's current
 * position. Monsters never take the exit edge — it has no meaning for them,
 * only the player escapes through it.
 */
export function nextMonsterPos(state: GameState, monster: Monster): Cell {
  const { pos } = monster;
  const dx = sign(state.player.x - pos.x);
  const dy = sign(state.player.y - pos.y);

  const tryHorizontal = (): Cell | null => {
    if (dx === 0) return null;
    const dir = dx > 0 ? 'RIGHT' : 'LEFT';
    if (!canStep(state, pos, dir)) return null;
    const dest = stepCell(pos, dir);
    return inBounds(state.size, dest) ? dest : null;
  };

  const tryVertical = (): Cell | null => {
    if (dy === 0) return null;
    const dir = dy > 0 ? 'DOWN' : 'UP';
    if (!canStep(state, pos, dir)) return null;
    const dest = stepCell(pos, dir);
    return inBounds(state.size, dest) ? dest : null;
  };

  const [first, second] =
    PRIORITY_AXIS[monster.kind] === 'horizontal'
      ? [tryHorizontal, tryVertical]
      : [tryVertical, tryHorizontal];

  return first() ?? second() ?? pos;
}

function withMonsterPos(state: GameState, id: string, pos: Cell): GameState {
  return {
    ...state,
    monsters: state.monsters.map((m) => (m.id === id ? { ...m, pos } : m)),
  };
}

function killMonsters(state: GameState, ids: string[]): GameState {
  return {
    ...state,
    monsters: state.monsters.map((m) => (ids.includes(m.id) ? { ...m, alive: false } : m)),
  };
}

/**
 * Sequential ordering: each monster (in level definition order) completes
 * all of its steps before the next monster moves. Every step is checked for
 * collisions individually.
 */
export function runMonsterTurn(state: GameState, events?: GameEvent[]): GameState {
  let s = state;
  const order = state.monsters.map((m) => m.id);

  outer: for (const id of order) {
    const steps = STEPS_PER_TURN[state.monsters.find((m) => m.id === id)!.kind];

    for (let i = 0; i < steps; i++) {
      if (s.status !== 'playing') break outer;

      const monster = s.monsters.find((m) => m.id === id)!;
      if (!monster.alive) continue outer;

      const dest = nextMonsterPos(s, monster);
      if (sameCell(dest, monster.pos)) continue;

      const from = monster.pos;
      s = withMonsterPos(s, id, dest);
      events?.push({ type: 'monsterMoved', id, from, to: dest });

      if (sameCell(dest, s.player)) {
        s = { ...s, status: 'lost', lossReason: 'caught' };
        events?.push({ type: 'caught' });
        break outer;
      }

      const collided = s.monsters.find((m) => m.id !== id && m.alive && sameCell(m.pos, dest));
      if (collided) {
        s = killMonsters(s, [id, collided.id]);
        events?.push({ type: 'monstersCollided', ids: [id, collided.id], at: dest });
        continue outer;
      }
    }
  }

  return s;
}
