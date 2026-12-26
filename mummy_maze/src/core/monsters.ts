import { inBounds, sameCell, stepCell } from './grid.js';
import type { Cell, Dir, GameEvent, GameState, Monster, MonsterKind } from './types.js';
import { canStep } from './walls.js';

type Axis = 'horizontal' | 'vertical';

export type MonsterSpec = { stepsPerTurn: number; firstAxis: Axis };

/** The red variants are the white ones with their axis preference reversed. */
export const MONSTERS: Record<MonsterKind, MonsterSpec> = {
  whiteMummy: { stepsPerTurn: 2, firstAxis: 'horizontal' },
  redMummy: { stepsPerTurn: 2, firstAxis: 'vertical' },
  whiteScorpion: { stepsPerTurn: 1, firstAxis: 'horizontal' },
  redScorpion: { stepsPerTurn: 1, firstAxis: 'vertical' },
};

function dirToward(axis: Axis, from: Cell, target: Cell): Dir | null {
  if (axis === 'horizontal') {
    if (target.x === from.x) return null;
    return target.x > from.x ? 'RIGHT' : 'LEFT';
  }
  if (target.y === from.y) return null;
  return target.y > from.y ? 'DOWN' : 'UP';
}

/**
 * One greedy, one-step-blind evaluation: close the distance on the preferred
 * axis, else on the other axis, else stand still. Monsters never pathfind and
 * never leave through the exit.
 */
export function nextMonsterPos(state: GameState, { kind, pos }: Monster): Cell {
  const { firstAxis } = MONSTERS[kind];
  const secondAxis: Axis = firstAxis === 'horizontal' ? 'vertical' : 'horizontal';

  for (const axis of [firstAxis, secondAxis]) {
    const dir = dirToward(axis, pos, state.player);
    if (!dir || !canStep(state, pos, dir)) continue;
    const dest = stepCell(pos, dir);
    if (inBounds(state.size, dest)) return dest;
  }
  return pos;
}

/**
 * Sequential ordering: each monster finishes all of its steps before the next
 * one moves, and collisions are checked after every single step. Two monsters
 * that meet destroy each other, whatever their kinds, and leave clear floor.
 */
export function runMonsterTurn(state: GameState, events?: GameEvent[]): GameState {
  const monsters = [...state.monsters];
  const caught = (): GameState => ({ ...state, monsters, status: 'lost', lossReason: 'caught' });

  for (let i = 0; i < monsters.length; i++) {
    for (let n = MONSTERS[monsters[i]!.kind].stepsPerTurn; n > 0 && monsters[i]!.alive; n--) {
      const mover = monsters[i]!;
      const to = nextMonsterPos(state, mover);
      if (sameCell(to, mover.pos)) break;

      monsters[i] = { ...mover, pos: to };
      events?.push({ type: 'monsterMoved', id: mover.id, from: mover.pos, to });

      if (sameCell(to, state.player)) {
        events?.push({ type: 'caught', at: to });
        return caught();
      }

      const j = monsters.findIndex((m, k) => k !== i && m.alive && sameCell(m.pos, to));
      if (j >= 0) {
        const other = monsters[j]!;
        monsters[i] = { ...monsters[i]!, alive: false };
        monsters[j] = { ...other, alive: false };
        events?.push({ type: 'monstersCollided', ids: [mover.id, other.id], at: to });
      }
    }
  }

  return { ...state, monsters };
}
