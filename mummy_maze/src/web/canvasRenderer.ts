import { GameState, MonsterKind } from '../core/types.js';

/** Fractional grid-space positions used to interpolate mid-animation. */
export type RenderOverrides = {
  player?: { x: number; y: number };
  monsters?: Record<string, { x: number; y: number }>;
};

const COLORS = {
  floor: '#241a13',
  floorAlt: '#2b1f16',
  wall: '#e8d9b0',
  exit: '#6fcf6f',
  trap: '#c0392b',
  key: '#f2c94c',
  gateClosed: '#c0392b',
  gateOpen: '#6fcf6f',
  player: '#4da6ff',
  playerRing: '#eaf4ff',
} as const;

const MONSTER_COLORS: Record<MonsterKind, string> = {
  whiteMummy: '#f2ede0',
  redMummy: '#d94f4f',
  whiteScorpion: '#c9c2b3',
  redScorpion: '#8f2626',
};

function cellPx(cell: { x: number; y: number }, cellSize: number): { x: number; y: number } {
  return { x: cell.x * cellSize, y: cell.y * cellSize };
}

/**
 * Pure function of (state, overrides) -> pixels. `overrides` supplies
 * fractional positions during animation playback; omit for the resting
 * (logical) render.
 */
export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cellSize: number,
  overrides: RenderOverrides = {},
): void {
  const { size } = state;
  const w = size * cellSize;
  ctx.clearRect(0, 0, w, w);

  drawFloor(ctx, state, cellSize);
  drawTraps(ctx, state, cellSize);
  drawKey(ctx, state, cellSize);
  drawWallsAndEdges(ctx, state, cellSize);
  drawMonsters(ctx, state, cellSize, overrides.monsters ?? {});
  drawPlayer(ctx, state, cellSize, overrides.player);
}

function drawFloor(ctx: CanvasRenderingContext2D, state: GameState, cellSize: number): void {
  for (let y = 0; y < state.size; y++) {
    for (let x = 0; x < state.size; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.floor : COLORS.floorAlt;
      ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
    }
  }
}

function drawTraps(ctx: CanvasRenderingContext2D, state: GameState, cellSize: number): void {
  ctx.strokeStyle = COLORS.trap;
  ctx.lineWidth = Math.max(2, cellSize * 0.06);
  for (const trap of state.traps) {
    const { x, y } = cellPx(trap, cellSize);
    const pad = cellSize * 0.3;
    ctx.beginPath();
    ctx.moveTo(x + pad, y + pad);
    ctx.lineTo(x + cellSize - pad, y + cellSize - pad);
    ctx.moveTo(x + cellSize - pad, y + pad);
    ctx.lineTo(x + pad, y + cellSize - pad);
    ctx.stroke();
  }
}

function drawKey(ctx: CanvasRenderingContext2D, state: GameState, cellSize: number): void {
  if (!state.key) return;
  const { x, y } = cellPx(state.key, cellSize);
  const cx = x + cellSize / 2;
  const cy = y + cellSize / 2;
  const r = cellSize * 0.18;
  ctx.fillStyle = COLORS.key;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawWallsAndEdges(ctx: CanvasRenderingContext2D, state: GameState, cellSize: number): void {
  const { size } = state;
  const wallWidth = Math.max(3, cellSize * 0.08);

  // interior + border walls (skip the exit and gate edges, drawn separately)
  ctx.strokeStyle = COLORS.wall;
  ctx.lineCap = 'round';

  for (let y = 0; y < size; y++) {
    for (let x = 0; x <= size; x++) {
      if (!state.vWalls[y]?.[x]) continue;
      if (isExitEdgeAtV(state, x, y) || isGateEdgeAtV(state, x, y)) continue;
      ctx.lineWidth = wallWidth;
      ctx.beginPath();
      ctx.moveTo(x * cellSize, y * cellSize);
      ctx.lineTo(x * cellSize, (y + 1) * cellSize);
      ctx.stroke();
    }
  }

  for (let y = 0; y <= size; y++) {
    for (let x = 0; x < size; x++) {
      if (!state.hWalls[y]?.[x]) continue;
      if (isExitEdgeAtH(state, x, y) || isGateEdgeAtH(state, x, y)) continue;
      ctx.lineWidth = wallWidth;
      ctx.beginPath();
      ctx.moveTo(x * cellSize, y * cellSize);
      ctx.lineTo((x + 1) * cellSize, y * cellSize);
      ctx.stroke();
    }
  }

  drawExit(ctx, state, cellSize);
  drawGate(ctx, state, cellSize, wallWidth);
}

function isExitEdgeAtV(state: GameState, x: number, y: number): boolean {
  const { exit } = state;
  if (exit.dir === 'LEFT') return exit.cell.x === x && exit.cell.y === y;
  if (exit.dir === 'RIGHT') return exit.cell.x === x - 1 && exit.cell.y === y;
  return false;
}

function isExitEdgeAtH(state: GameState, x: number, y: number): boolean {
  const { exit } = state;
  if (exit.dir === 'UP') return exit.cell.x === x && exit.cell.y === y;
  if (exit.dir === 'DOWN') return exit.cell.x === x && exit.cell.y === y - 1;
  return false;
}

function isGateEdgeAtV(state: GameState, x: number, y: number): boolean {
  const { gate } = state;
  if (!gate) return false;
  if (gate.dir === 'LEFT') return gate.cell.x === x && gate.cell.y === y;
  if (gate.dir === 'RIGHT') return gate.cell.x === x - 1 && gate.cell.y === y;
  return false;
}

function isGateEdgeAtH(state: GameState, x: number, y: number): boolean {
  const { gate } = state;
  if (!gate) return false;
  if (gate.dir === 'UP') return gate.cell.x === x && gate.cell.y === y;
  if (gate.dir === 'DOWN') return gate.cell.x === x && gate.cell.y === y - 1;
  return false;
}

function drawExit(ctx: CanvasRenderingContext2D, state: GameState, cellSize: number): void {
  const { exit, size } = state;
  ctx.strokeStyle = COLORS.exit;
  ctx.lineWidth = Math.max(4, cellSize * 0.12);
  ctx.lineCap = 'round';
  const { x, y } = cellPx(exit.cell, cellSize);
  ctx.beginPath();
  switch (exit.dir) {
    case 'LEFT':
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + cellSize);
      break;
    case 'RIGHT':
      ctx.moveTo(x + cellSize, y);
      ctx.lineTo(x + cellSize, y + cellSize);
      break;
    case 'UP':
      ctx.moveTo(x, y);
      ctx.lineTo(x + cellSize, y);
      break;
    case 'DOWN':
      ctx.moveTo(x, y + cellSize);
      ctx.lineTo(x + cellSize, y + cellSize);
      break;
  }
  ctx.stroke();
  void size;
}

function drawGate(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cellSize: number,
  wallWidth: number,
): void {
  if (!state.gate) return;
  const { cell, dir } = state.gate;
  const { x, y } = cellPx(cell, cellSize);
  ctx.strokeStyle = state.hasKey ? COLORS.gateOpen : COLORS.gateClosed;
  ctx.lineWidth = wallWidth;
  ctx.setLineDash(state.hasKey ? [cellSize * 0.15, cellSize * 0.1] : []);
  ctx.beginPath();
  switch (dir) {
    case 'LEFT':
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + cellSize);
      break;
    case 'RIGHT':
      ctx.moveTo(x + cellSize, y);
      ctx.lineTo(x + cellSize, y + cellSize);
      break;
    case 'UP':
      ctx.moveTo(x, y);
      ctx.lineTo(x + cellSize, y);
      break;
    case 'DOWN':
      ctx.moveTo(x, y + cellSize);
      ctx.lineTo(x + cellSize, y + cellSize);
      break;
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawMonsters(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cellSize: number,
  overrides: Record<string, { x: number; y: number }>,
): void {
  for (const m of state.monsters) {
    if (!m.alive) continue;
    const pos = overrides[m.id] ?? m.pos;
    const { x, y } = cellPx(pos, cellSize);
    const cx = x + cellSize / 2;
    const cy = y + cellSize / 2;
    const r = cellSize * 0.32;

    ctx.fillStyle = MONSTER_COLORS[m.kind];
    ctx.beginPath();
    if (m.kind.includes('Scorpion')) {
      // diamond
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
    } else {
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.strokeStyle = m.kind.startsWith('red') ? '#4a0000' : '#00000055';
    ctx.lineWidth = Math.max(1, cellSize * 0.03);
    ctx.stroke();
  }
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cellSize: number,
  override?: { x: number; y: number },
): void {
  const pos = override ?? state.player;
  const { x, y } = cellPx(pos, cellSize);
  const cx = x + cellSize / 2;
  const cy = y + cellSize / 2;
  const r = cellSize * 0.3;

  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.playerRing;
  ctx.lineWidth = Math.max(2, cellSize * 0.05);
  ctx.stroke();
}
