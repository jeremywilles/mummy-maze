import { sameCell } from './grid.js';
import type { Cell, Dir, GameState, MonsterKind } from './types.js';
import { hasWall, isExitEdge, isGateEdge } from './walls.js';

const MONSTER_GLYPH: Record<MonsterKind, string> = {
  whiteMummy: 'M',
  redMummy: 'm',
  whiteScorpion: 'S',
  redScorpion: 's',
};

function cellGlyph(state: GameState, cell: Cell): string {
  if (sameCell(state.player, cell)) return '@';
  const monster = state.monsters.find((m) => m.alive && sameCell(m.pos, cell));
  if (monster) return MONSTER_GLYPH[monster.kind];
  if (state.key && sameCell(state.key, cell)) return 'K';
  return state.traps.some((t) => sameCell(t, cell)) ? '^' : '.';
}

function edgeGlyph(state: GameState, cell: Cell, dir: Dir): string {
  if (isExitEdge(state, cell, dir)) return 'E';
  if (isGateEdge(state.gate, cell, dir)) return state.hasKey ? ':' : '#';
  if (!hasWall(state, cell, dir)) return ' ';
  return dir === 'LEFT' || dir === 'RIGHT' ? '|' : '-';
}

function statusLine({ status, turn, hasKey, lossReason }: GameState): string {
  if (status === 'won') return `WON in ${turn} turns`;
  if (status === 'lost') return `LOST (${lossReason}) at turn ${turn}`;
  return `turn ${turn}${hasKey ? ' | has key' : ''}`;
}

/** ASCII drawing of a state, for the terminal and for debugging. */
export function renderAscii(state: GameState): string {
  const span = Array.from({ length: state.size }, (_, i) => i);
  const rule = (y: number, dir: Dir) =>
    `+${span.map((x) => `${edgeGlyph(state, { x, y }, dir).repeat(3)}+`).join('')}`;
  const row = (y: number) =>
    span.map((x) => `${edgeGlyph(state, { x, y }, 'LEFT')} ${cellGlyph(state, { x, y })} `).join('') +
    edgeGlyph(state, { x: state.size - 1, y }, 'RIGHT');

  return [
    ...span.flatMap((y) => [rule(y, 'UP'), row(y)]),
    rule(state.size - 1, 'DOWN'),
    statusLine(state),
  ].join('\n');
}
