import { Cell, GameState, MonsterKind } from './types.js';

const MONSTER_GLYPH: Record<MonsterKind, string> = {
  whiteMummy: 'M',
  redMummy: 'm',
  whiteScorpion: 'S',
  redScorpion: 's',
};

function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

function cellGlyph(state: GameState, cell: Cell): string {
  if (sameCell(state.player, cell)) return '@';
  const monster = state.monsters.find((m) => m.alive && sameCell(m.pos, cell));
  if (monster) return MONSTER_GLYPH[monster.kind];
  if (state.key && sameCell(state.key, cell)) return 'K';
  if (state.traps.some((t) => sameCell(t, cell))) return '^';
  return '.';
}

function vEdgeGlyph(state: GameState, x: number, y: number): string {
  if (state.exit.dir === 'LEFT' && state.exit.cell.x === x && state.exit.cell.y === y) return 'E';
  if (
    state.exit.dir === 'RIGHT' &&
    state.exit.cell.x === x - 1 &&
    state.exit.cell.y === y
  )
    return 'E';
  if (state.gate && state.gate.cell.x === x && state.gate.cell.y === y) {
    if (state.gate.dir === 'LEFT') return state.hasKey ? ':' : '#';
  }
  if (
    state.gate &&
    state.gate.dir === 'RIGHT' &&
    state.gate.cell.x === x - 1 &&
    state.gate.cell.y === y
  ) {
    return state.hasKey ? ':' : '#';
  }
  return state.vWalls[y]?.[x] ? '|' : ' ';
}

function hEdgeGlyph(state: GameState, x: number, y: number): string {
  if (state.exit.dir === 'UP' && state.exit.cell.x === x && state.exit.cell.y === y) return 'E';
  if (
    state.exit.dir === 'DOWN' &&
    state.exit.cell.x === x &&
    state.exit.cell.y === y - 1
  )
    return 'E';
  if (state.gate && state.gate.cell.x === x && state.gate.cell.y === y) {
    if (state.gate.dir === 'UP') return state.hasKey ? ':' : '#';
  }
  if (
    state.gate &&
    state.gate.dir === 'DOWN' &&
    state.gate.cell.x === x &&
    state.gate.cell.y === y - 1
  ) {
    return state.hasKey ? ':' : '#';
  }
  return state.hWalls[y]?.[x] ? '-' : ' ';
}

/** Pure ASCII rendering of a GameState. For debugging / console play only. */
export function renderAscii(state: GameState): string {
  const { size } = state;
  const lines: string[] = [];

  for (let y = 0; y <= size; y++) {
    let hLine = '+';
    for (let x = 0; x < size; x++) {
      hLine += hEdgeGlyph(state, x, y).repeat(3) + '+';
    }
    lines.push(hLine);

    if (y < size) {
      let row = '';
      for (let x = 0; x < size; x++) {
        row += vEdgeGlyph(state, x, y) + ` ${cellGlyph(state, { x, y })} `;
      }
      row += vEdgeGlyph(state, size, y);
      lines.push(row);
    }
  }

  const statusLine =
    state.status === 'playing'
      ? `turn ${state.turn}${state.hasKey ? ' | has key' : ''}`
      : state.status === 'won'
        ? `WON in ${state.turn} turns`
        : `LOST (${state.lossReason}) at turn ${state.turn}`;

  lines.push(statusLine);
  return lines.join('\n');
}
