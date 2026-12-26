import type { Cell, Dir, Edge, GameState } from '../../core/types.js';
import { hasWall, isExitEdge } from '../../core/walls.js';
import { COLORS, type Ctx, ellipse, INK, line, noise, shape, stroke } from './paint.js';

export type Margins = { top: number; right: number; bottom: number; left: number };

/**
 * Space around the grid, in cells: the tall back wall above, thin rock on the
 * other sides, and room for the doorway on whichever side has the exit.
 */
export function marginsFor({ exit }: GameState): Margins {
  const side = (dir: Dir) => (exit.dir === dir ? 0.85 : 0.3);
  return { top: 0.95, right: side('RIGHT'), bottom: side('DOWN'), left: side('LEFT') };
}

const THICK = 0.18;
const HEIGHT = 0.1;

/** Everything that never changes during a level. Drawn once and cached. */
export function drawGround(ctx: Ctx, state: GameState): void {
  const { size } = state;
  const margins = marginsFor(state);
  drawChamberWalls(ctx, size, margins);

  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) drawFloorTile(ctx, x, y);
  for (const trap of state.traps) drawTrap(ctx, trap);
  drawExit(ctx, state.exit, margins);

  const rim = ctx.createRadialGradient(size / 2, size / 2, size * 0.35, size / 2, size / 2, size * 0.8);
  rim.addColorStop(0, 'rgba(40, 16, 8, 0)');
  rim.addColorStop(1, 'rgba(40, 16, 8, 0.38)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, size, size);
}

function drawChamberWalls(ctx: Ctx, size: number, { top, right, bottom, left }: Margins): void {
  ctx.fillStyle = COLORS.rock;
  ctx.fillRect(-left, -top, size + left + right, size + top + bottom);

  ctx.fillStyle = COLORS.rockFace;
  ctx.fillRect(0, -top + 0.2, size, top - 0.2);
  for (let row = 0; row < 2; row++) {
    const y = -top + 0.2 + row * 0.38;
    line(ctx, COLORS.wallJoint, 0.025, [0, y], [size, y]);
    for (let x = row * 0.5; x < size; x++) line(ctx, COLORS.wallJoint, 0.025, [x, y], [x, y + 0.38]);
  }
  // Glyphs run closer together than the squares, so the frieze never reads as a row of floor.
  for (let x = 0.3; x < size; x += 0.6) {
    drawGlyph(ctx, x, -0.36, Math.floor(noise(x, 0, 5) * 4), 'rgba(245, 189, 53, 0.4)', 0.7);
  }
  const shade = ctx.createLinearGradient(0, -top, 0, 0);
  shade.addColorStop(0, 'rgba(30, 12, 6, 0.1)');
  shade.addColorStop(1, 'rgba(30, 12, 6, 0.6)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, -top + 0.2, size, top - 0.2);

  ctx.beginPath();
  ctx.rect(0, 0, size, size);
  stroke(ctx, INK, 0.09);
  line(ctx, INK, 0.2, [0, -0.07], [size, -0.07]);
  line(ctx, COLORS.wallTop, 0.13, [0, -0.08], [size, -0.08]);
  line(ctx, COLORS.wallTop, 0.1, [-0.07, -top + 0.2], [-0.07, size + 0.07], [size + 0.07, size + 0.07], [size + 0.07, -top + 0.2]);
  line(ctx, COLORS.wallTop, 0.1, [-0.12, -top + 0.17], [size + 0.12, -top + 0.17]);
}

function drawFloorTile(ctx: Ctx, x: number, y: number): void {
  const n = noise(x, y);
  ctx.fillStyle = COLORS.floor[Math.floor(n * COLORS.floor.length)]!;
  ctx.fillRect(x, y, 1, 1);
  ctx.fillStyle = 'rgba(255, 226, 170, 0.2)';
  ctx.fillRect(x, y, 1, 0.035);
  ctx.fillRect(x, y, 0.035, 1);
  line(ctx, COLORS.floorLine, 0.022, [x + 1, y], [x + 1, y + 1], [x, y + 1]);
  if (n > 0.86) drawGlyph(ctx, x + 0.5, y + 0.5, Math.floor(noise(x, y, 2) * 4), 'rgba(110, 66, 30, 0.38)', 1.2);
  else if (n < 0.14) {
    line(ctx, 'rgba(110, 66, 30, 0.55)', 0.018, [x + 0.1, y + 0.2], [x + 0.28, y + 0.34], [x + 0.3, y + 0.5], [x + 0.44, y + 0.58]);
  }
}

/** Small carved hieroglyphs: eye, water, sun, reed. */
function drawGlyph(ctx: Ctx, x: number, y: number, kind: number, color: string, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  if (kind === 0) {
    ctx.moveTo(-0.17, 0);
    ctx.quadraticCurveTo(0, -0.16, 0.17, 0);
    ctx.quadraticCurveTo(0, 0.1, -0.17, 0);
    ellipse(ctx, 0, -0.01, 0.04, 0.04);
    ctx.moveTo(0, 0.06);
    ctx.lineTo(-0.05, 0.17);
  } else if (kind === 1) {
    for (const dy of [-0.09, 0, 0.09]) {
      ctx.moveTo(-0.18, dy);
      for (let i = 1; i <= 6; i++) ctx.lineTo(-0.18 + i * 0.06, dy + (i % 2 ? -0.045 : 0));
    }
  } else if (kind === 2) {
    ellipse(ctx, 0, -0.03, 0.1, 0.1);
    ctx.moveTo(-0.17, 0.13);
    ctx.lineTo(0.17, 0.13);
  } else {
    ctx.moveTo(0, 0.17);
    ctx.lineTo(0, -0.15);
    ctx.quadraticCurveTo(0.13, -0.1, 0.02, 0.03);
  }
  stroke(ctx, color, 0.028);
  ctx.restore();
}

export function drawTrap(ctx: Ctx, { x, y }: Cell): void {
  ctx.save();
  ctx.translate(x + 0.5, y + 0.5);
  shape(ctx, '#1c0f0a', () => ctx.roundRect(-0.36, -0.34, 0.72, 0.7, 0.07), 0.04);
  ctx.fillStyle = '#3c2115';
  ctx.fillRect(-0.34, -0.32, 0.68, 0.12);
  for (const [sx, sy] of [[-0.2, 0.05], [0, -0.02], [0.2, 0.05], [-0.1, 0.27], [0.1, 0.27]] as const) {
    shape(ctx, COLORS.ironLight, () => {
      ctx.moveTo(sx - 0.07, sy);
      ctx.lineTo(sx, sy - 0.24);
      ctx.lineTo(sx + 0.07, sy);
      ctx.closePath();
    }, 0.02);
    line(ctx, '#d64a2c', 0.03, [sx - 0.012, sy - 0.18], [sx, sy - 0.225], [sx + 0.012, sy - 0.18]);
  }
  ctx.restore();
}

/** A stone doorway with stairs up into daylight, filling the margin beside the exit cell. */
function drawExit(ctx: Ctx, { cell, dir }: Edge, margins: Margins): void {
  ctx.save();
  ctx.translate(cell.x + 0.5, cell.y + 0.5);
  // Draw every exit as if it opened upward, then turn it.
  ctx.rotate({ UP: 0, RIGHT: Math.PI / 2, DOWN: Math.PI, LEFT: -Math.PI / 2 }[dir]);
  ctx.translate(0, -0.5);
  const depth = { UP: margins.top, DOWN: margins.bottom, LEFT: margins.left, RIGHT: margins.right }[dir] - 0.06;

  shape(ctx, INK, () => ctx.rect(-0.46, -depth, 0.92, depth + 0.06), 0);
  const steps = ['#a87440', '#c9984f', '#e6bf74', '#f8dd9c', COLORS.daylight];
  const rise = (depth - 0.12) / steps.length;
  steps.forEach((color, i) => {
    const half = 0.4 - i * 0.03;
    const y = 0.02 - rise * (i + 1);
    ctx.fillStyle = color;
    ctx.fillRect(-half, y, half * 2, rise);
    ctx.fillStyle = 'rgba(51, 25, 15, 0.55)';
    ctx.fillRect(-half, y + rise - 0.03, half * 2, 0.03);
  });

  for (const s of [-1, 1]) {
    shape(ctx, COLORS.wallTop, () => ctx.roundRect(s * 0.5 - 0.1, -depth, 0.2, depth + 0.1, 0.03), 0.035);
    for (const y of [-0.06, -depth + 0.24]) {
      shape(ctx, COLORS.faience, () => ctx.rect(s * 0.5 - 0.1, y, 0.2, 0.09), 0.02);
    }
  }
  shape(ctx, COLORS.gold, () => ctx.roundRect(-0.62, -depth - 0.02, 1.24, 0.17, 0.04), 0.035);
  shape(ctx, '#e2521d', () => ellipse(ctx, 0, -depth + 0.065, 0.06, 0.06), 0.02);

  // Daylight falling onto the exit square.
  const beam = ctx.createLinearGradient(0, 0, 0, 1);
  beam.addColorStop(0, 'rgba(255, 246, 205, 0.95)');
  beam.addColorStop(1, 'rgba(255, 246, 205, 0.1)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-0.4, 0.06);
  ctx.lineTo(0.4, 0.06);
  ctx.lineTo(0.48, 0.97);
  ctx.lineTo(-0.48, 0.97);
  ctx.fill();
  ctx.restore();
}

/** Interior walls along the top edge and left edges of row `y`, back to front. */
export function drawWallRow(ctx: Ctx, state: GameState, y: number): void {
  for (let x = 0; x < state.size; x++) {
    if (y > 0 && hasWall(state, { x, y }, 'UP')) {
      drawSlab(ctx, x - THICK / 2, y - THICK / 2, 1 + THICK, THICK);
    }
  }
  for (let x = 1; x < state.size; x++) {
    if (!hasWall(state, { x, y }, 'LEFT')) continue;
    // In the top row, start below the back wall instead of poking up through it.
    const top = y === 0 ? HEIGHT + 0.03 : -THICK / 2;
    drawSlab(ctx, x - THICK / 2, y + top, THICK, 1 + THICK / 2 - top);
  }
}

/** A stone slab standing on footprint (x, y, w, d), seen from above and slightly left. */
function drawSlab(ctx: Ctx, x: number, y: number, w: number, d: number): void {
  ctx.fillStyle = 'rgba(51, 25, 15, 0.28)';
  ctx.fillRect(x + 0.05, y + d - 0.02, w, 0.1);
  shape(ctx, COLORS.wallFront, () => ctx.roundRect(x, y - HEIGHT, w, d + HEIGHT, 0.025), 0.045);
  // A dark right side gives vertical walls the same brick body as horizontal ones.
  const side = w > d ? 0.03 : 0.085;
  ctx.fillStyle = COLORS.wallTop;
  ctx.fillRect(x, y - HEIGHT, w - side, d);
  ctx.fillStyle = COLORS.wallTopEdge;
  if (w > d) {
    ctx.fillRect(x, y - HEIGHT, w - side, 0.03);
    line(ctx, COLORS.wallJoint, 0.02, [x + w / 2, y + d - HEIGHT], [x + w / 2, y + d]);
  } else {
    ctx.fillRect(x, y - HEIGHT, 0.03, d);
    const joint = y + d / 2 - HEIGHT;
    line(ctx, COLORS.wallJoint, 0.02, [x, joint], [x + w, joint]);
  }
}

/** The gate, `open` 0..1. Opening slides the bars away and leaves the posts. */
export function drawGate(ctx: Ctx, { cell, dir }: Edge, open: number): void {
  const alongX = dir === 'UP' || dir === 'DOWN';
  const x = cell.x + (dir === 'RIGHT' ? 1 : 0);
  const y = cell.y + (dir === 'DOWN' ? 1 : 0);
  const at = (t: number): [number, number] => (alongX ? [x + t, y] : [x, y + t]);
  const lift = alongX ? 0.46 : 0.26;

  if (open < 1) {
    for (const t of [0.22, 0.36, 0.5, 0.64, 0.78]) {
      const [bx, by] = at(t);
      const h = lift * (1 - open);
      line(ctx, INK, 0.1, [bx, by + 0.03], [bx, by - h]);
      line(ctx, COLORS.ironLight, 0.05, [bx, by + 0.02], [bx, by - h + 0.01]);
    }
    const a = at(0.1);
    const b = at(0.9);
    for (const at of [0.3, 0.85]) {
      const h = lift * at * (1 - open);
      line(ctx, INK, 0.1, [a[0], a[1] - h], [b[0], b[1] - h]);
      line(ctx, COLORS.gold, 0.055, [a[0], a[1] - h], [b[0], b[1] - h]);
    }
    // A keyhole plate, matching the ankh that opens it.
    const [mx, my] = at(0.5);
    ctx.save();
    ctx.globalAlpha = 1 - open;
    shape(ctx, COLORS.gold, () => ellipse(ctx, mx, my - lift * 0.55, 0.12, 0.13), 0.03);
    shape(ctx, INK, () => {
      ellipse(ctx, mx, my - lift * 0.55 - 0.03, 0.035, 0.035);
      ctx.rect(mx - 0.016, my - lift * 0.55 - 0.02, 0.032, 0.08);
    }, 0);
    ctx.restore();
  }
  for (const t of [0.04, 0.96]) {
    const [px, py] = at(t);
    shape(ctx, COLORS.gold, () => ctx.roundRect(px - 0.09, py - 0.5, 0.18, 0.56, 0.03));
    shape(ctx, COLORS.lapis, () => ctx.rect(px - 0.09, py - 0.36, 0.18, 0.08), 0.018);
  }
}

/** Columns (cell x) of the back wall that carry a torch. */
export function torchColumns(state: GameState): number[] {
  return Array.from({ length: state.size }, (_, x) => x).filter(
    (x) => x % 3 === 1 && !isExitEdge(state, { x, y: 0 }, 'UP'),
  );
}

export function drawTorch(ctx: Ctx, x: number, size: number, time: number): void {
  const flick = Math.sin(time * 11 + x * 3) * 0.5 + Math.sin(time * 17 + x) * 0.5;
  ctx.save();
  ctx.translate(x + 0.5, -0.36);

  const light = ctx.createRadialGradient(0, -0.1, 0.05, 0, 0.2, 1.7 + flick * 0.06);
  light.addColorStop(0, 'rgba(255, 190, 80, 0.5)');
  light.addColorStop(1, 'rgba(255, 170, 60, 0)');
  // Keep the light inside the chamber.
  const left = Math.max(-1.8, -x - 0.5);
  const right = Math.min(1.8, size - x - 0.5);
  ctx.fillStyle = light;
  ctx.fillRect(left, -0.36, right - left, 2.4);

  shape(ctx, '#6d3f22', () => {
    ctx.moveTo(-0.075, 0);
    ctx.lineTo(0.075, 0);
    ctx.lineTo(0.03, 0.28);
    ctx.lineTo(-0.03, 0.28);
    ctx.closePath();
  });
  for (const [color, s] of [['#e2521d', 1], ['#ffa62b', 0.68], ['#fff0a8', 0.36]] as const) {
    ctx.beginPath();
    ctx.moveTo(-0.11 * s, 0);
    ctx.quadraticCurveTo(-0.14 * s, -0.15 * s, flick * 0.03, (-0.34 - flick * 0.03) * s);
    ctx.quadraticCurveTo(0.14 * s, -0.15 * s, 0.11 * s, 0);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

/** What an explosion leaves on the floor. Purely visual: the square is clear. */
export function drawScorch(ctx: Ctx, { x, y }: Cell): void {
  ctx.save();
  ctx.translate(x + 0.5, y + 0.55);
  ctx.beginPath();
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = i % 2 ? 0.2 : 0.35 + noise(x + (i % 18), y) * 0.08;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.72);
  }
  ctx.fillStyle = 'rgba(40, 18, 10, 0.5)';
  ctx.fill();
  ctx.restore();
}
