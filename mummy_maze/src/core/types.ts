export type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type Action = Dir | 'WAIT';

export type Cell = { x: number; y: number };

export type MonsterKind = 'whiteMummy' | 'redMummy' | 'whiteScorpion' | 'redScorpion';

export type Monster = { id: string; kind: MonsterKind; pos: Cell; alive: boolean };

export type MonsterCollisionMode = 'annihilate' | 'blockingRubble' | 'passThrough';

export type LossReason = 'caught' | 'trap';

export type GameState = {
  size: number;
  // vWalls[y][x] === true -> wall on the LEFT edge of cell (x, y). x ranges 0..N.
  vWalls: boolean[][];
  // hWalls[y][x] === true -> wall on the TOP edge of cell (x, y). y ranges 0..N.
  hWalls: boolean[][];
  exit: { cell: Cell; dir: Dir };
  player: Cell;
  monsters: Monster[];
  traps: Cell[];
  key: Cell | null;
  gate: { cell: Cell; dir: Dir } | null;
  hasKey: boolean;
  status: 'playing' | 'won' | 'lost';
  lossReason?: LossReason;
  turn: number;
};

/**
 * Discrete, animatable events emitted during a turn's resolution. Optional
 * and purely additive — `step()` stays pure and fast for the solver; the
 * renderer opts in by passing a sink array.
 */
export type GameEvent =
  | { type: 'playerMoved'; from: Cell; to: Cell }
  | { type: 'monsterMoved'; id: string; from: Cell; to: Cell }
  | { type: 'monstersCollided'; ids: [string, string]; at: Cell }
  | { type: 'keyTaken'; at: Cell }
  | { type: 'trapped'; at: Cell }
  | { type: 'caught' }
  | { type: 'won' };

export const DIRS: Dir[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];

export const DELTA: Record<Dir, { dx: number; dy: number }> = {
  UP: { dx: 0, dy: -1 },
  DOWN: { dx: 0, dy: 1 },
  LEFT: { dx: -1, dy: 0 },
  RIGHT: { dx: 1, dy: 0 },
};
