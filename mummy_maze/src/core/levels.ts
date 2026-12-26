import { inBounds } from './grid.js';
import type { Cell, Dir, Edge, GameState, MonsterKind } from './types.js';
import { createWalls, isBorderEdge } from './walls.js';

type Pair = [number, number];

/** Serializable level format. Walls are sparse interior lists; the border is implied. */
export type LevelDef = {
  id: string;
  size: number;
  walls: {
    /** [x, y]: wall on the left edge of (x, y). */
    vertical: Pair[];
    /** [x, y]: wall on the top edge of (x, y). */
    horizontal: Pair[];
  };
  exit: { cell: Pair; dir: Dir };
  player: Pair;
  monsters: { kind: MonsterKind; pos: Pair }[];
  traps: Pair[];
  key?: Pair | null;
  gate?: { cell: Pair; dir: Dir } | null;
  /** Fewest moves that solve the level. */
  parMoves?: number;
};

export class LevelValidationError extends Error {}

const toCell = ([x, y]: Pair): Cell => ({ x, y });
const toEdge = ({ cell, dir }: { cell: Pair; dir: Dir }): Edge => ({ cell: toCell(cell), dir });

/** Builds the starting state, throwing LevelValidationError on a malformed level. */
export function loadLevel(def: LevelDef): GameState {
  const { size } = def;
  const { vWalls, hWalls } = createWalls(size);

  for (const [x, y] of def.walls.vertical) {
    assert(vWalls[y]?.[x] !== undefined, `vertical wall [${x},${y}] out of bounds`);
    vWalls[y]![x] = true;
  }
  for (const [x, y] of def.walls.horizontal) {
    assert(hWalls[y]?.[x] !== undefined, `horizontal wall [${x},${y}] out of bounds`);
    hWalls[y]![x] = true;
  }

  const state: GameState = {
    size,
    vWalls,
    hWalls,
    exit: toEdge(def.exit),
    player: toCell(def.player),
    monsters: def.monsters.map(({ kind, pos }, i) => ({
      id: `${kind}-${i}`,
      kind,
      pos: toCell(pos),
      alive: true,
    })),
    traps: def.traps.map(toCell),
    key: def.key ? toCell(def.key) : null,
    gate: def.gate ? toEdge(def.gate) : null,
    hasKey: false,
    status: 'playing',
    turn: 0,
  };
  validate(state);
  return state;
}

function validate(state: GameState): void {
  const { size, exit, gate, key } = state;

  const entities: [string, Cell][] = [
    ['player', state.player],
    ...state.monsters.map((m): [string, Cell] => [m.id, m.pos]),
    ...state.traps.map((t, i): [string, Cell] => [`trap-${i}`, t]),
    ...(key ? [['key', key] as [string, Cell]] : []),
  ];
  const occupied = new Map<string, string>();
  for (const [label, cell] of entities) {
    const at = `${cell.x},${cell.y}`;
    assert(inBounds(size, cell), `${label} is out of bounds at ${at}`);
    assert(!occupied.has(at), `${label} overlaps ${occupied.get(at)} at ${at}`);
    occupied.set(at, label);
  }

  assert(isBorderEdge(size, exit), 'exit must be on a border edge');
  assert((key === null) === (gate === null), 'key must be present iff gate is present');
  if (gate) {
    assert(
      inBounds(size, gate.cell) && !isBorderEdge(size, gate),
      'gate must be on an interior edge',
    );
  }
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new LevelValidationError(message);
}
