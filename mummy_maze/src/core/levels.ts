import { Cell, Dir, GameState, Monster, MonsterKind } from './types.js';
import { createBorderedWalls, inBounds } from './walls.js';

export type LevelDef = {
  id: string;
  name: string;
  size: number;
  walls: {
    vertical: [number, number][];
    horizontal: [number, number][];
  };
  exit: { cell: [number, number]; dir: Dir };
  player: [number, number];
  monsters: { kind: MonsterKind; pos: [number, number] }[];
  traps: [number, number][];
  key?: [number, number] | null;
  gate?: { cell: [number, number]; dir: Dir } | null;
  parMoves?: number;
};

function toCell([x, y]: [number, number]): Cell {
  return { x, y };
}

export class LevelValidationError extends Error {}

export function loadLevel(def: LevelDef): GameState {
  const { size } = def;
  const { vWalls, hWalls } = createBorderedWalls(size);

  for (const [x, y] of def.walls.vertical) {
    const row = vWalls[y];
    if (!row || x < 0 || x > size) {
      throw new LevelValidationError(`vertical wall [${x},${y}] out of bounds`);
    }
    row[x] = true;
  }
  for (const [x, y] of def.walls.horizontal) {
    const row = hWalls[y];
    if (!row || x < 0 || x >= size) {
      throw new LevelValidationError(`horizontal wall [${x},${y}] out of bounds`);
    }
    row[x] = true;
  }

  const player = toCell(def.player);
  const exit = { cell: toCell(def.exit.cell), dir: def.exit.dir };
  const traps = def.traps.map(toCell);
  const key = def.key ? toCell(def.key) : null;
  const gate = def.gate ? { cell: toCell(def.gate.cell), dir: def.gate.dir } : null;
  const monsters: Monster[] = def.monsters.map((m, i) => ({
    id: `${m.kind}-${i}`,
    kind: m.kind,
    pos: toCell(m.pos),
    alive: true,
  }));

  const state: GameState = {
    size,
    vWalls,
    hWalls,
    exit,
    player,
    monsters,
    traps,
    key,
    gate,
    hasKey: false,
    status: 'playing',
    turn: 0,
  };

  validate(state, def);
  return state;
}

function validate(state: GameState, def: LevelDef): void {
  const { size } = state;

  const entities: { label: string; cell: Cell }[] = [
    { label: 'player', cell: state.player },
    ...state.monsters.map((m) => ({ label: m.id, cell: m.pos })),
  ];

  for (const e of entities) {
    if (!inBounds(size, e.cell)) {
      throw new LevelValidationError(`${e.label} is out of bounds: ${JSON.stringify(e.cell)}`);
    }
  }

  const seen = new Map<string, string>();
  for (const e of entities) {
    const key = `${e.cell.x},${e.cell.y}`;
    const clash = seen.get(key);
    if (clash) {
      throw new LevelValidationError(`${e.label} overlaps ${clash} at ${key}`);
    }
    seen.set(key, e.label);
  }

  if (!isBorderEdge(size, state.exit.cell, state.exit.dir)) {
    throw new LevelValidationError('exit must be on a border edge');
  }

  if (state.gate) {
    if (isBorderEdge(size, state.gate.cell, state.gate.dir)) {
      throw new LevelValidationError('gate must be on an interior edge');
    }
  }

  const hasKey = state.key !== null;
  const hasGate = state.gate !== null;
  if (hasKey !== hasGate) {
    throw new LevelValidationError('key must be present iff gate is present');
  }
}

function isBorderEdge(size: number, cell: Cell, dir: Dir): boolean {
  switch (dir) {
    case 'UP':
      return cell.y === 0;
    case 'DOWN':
      return cell.y === size - 1;
    case 'LEFT':
      return cell.x === 0;
    case 'RIGHT':
      return cell.x === size - 1;
  }
}
