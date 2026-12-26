export type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type Action = Dir | 'WAIT';

export type Cell = { x: number; y: number };

/** One side of a cell. The same physical edge can be named from either cell it separates. */
export type Edge = { cell: Cell; dir: Dir };

export type MonsterKind = 'whiteMummy' | 'redMummy' | 'whiteScorpion' | 'redScorpion';

export type Monster = { id: string; kind: MonsterKind; pos: Cell; alive: boolean };

export type LossReason = 'caught' | 'trap';

export type GameState = {
  size: number;
  /** vWalls[y][x]: wall on the LEFT edge of cell (x, y). x ranges 0..size. */
  vWalls: boolean[][];
  /** hWalls[y][x]: wall on the TOP edge of cell (x, y). y ranges 0..size. */
  hWalls: boolean[][];
  exit: Edge;
  player: Cell;
  /** Array order is turn order. */
  monsters: Monster[];
  traps: Cell[];
  key: Cell | null;
  gate: Edge | null;
  hasKey: boolean;
  status: 'playing' | 'won' | 'lost';
  lossReason?: LossReason;
  turn: number;
};

/** What happened during a turn, in order, for the renderer to play back. */
export type GameEvent =
  | { type: 'playerMoved'; from: Cell; to: Cell }
  | { type: 'monsterMoved'; id: string; from: Cell; to: Cell }
  | { type: 'monstersCollided'; ids: [string, string]; at: Cell }
  | { type: 'keyTaken'; at: Cell }
  | { type: 'trapped'; at: Cell }
  | { type: 'caught'; at: Cell }
  | { type: 'won' };
