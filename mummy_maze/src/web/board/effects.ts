import type { Cell } from '../../core/types.js';
import { COLORS, type Ctx, ellipse, INK, shape } from './paint.js';
import { drawAnkh } from './sprites.js';

/** A short animation on top of the board. `t` runs 0..1. */
export type Effect = { duration: number; draw: (ctx: Ctx, t: number) => void };

const easeOut = (t: number) => 1 - (1 - t) ** 3;

function burst(ctx: Ctx, color: string, points: number, outer: number, inner: number, spin: number): void {
  shape(ctx, color, () => {
    for (let i = 0; i < points * 2; i++) {
      const a = (i / (points * 2)) * Math.PI * 2 + spin;
      const r = i % 2 ? inner : outer * (0.85 + ((i * 7) % 5) * 0.06);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  }, 0.035);
}

/** Two monsters meeting: a comic blast, smoke, and flying scraps in the victims' colours. */
export function explosion({ x, y }: Cell, scraps: readonly string[]): Effect {
  const pieces = Array.from({ length: 18 }, (_, i) => ({
    angle: (i / 18) * Math.PI * 2 + (i % 3) * 0.2,
    reach: 0.75 + ((i * 13) % 7) * 0.12,
    color: scraps[i % scraps.length]!,
    spin: (i % 2 ? 1 : -1) * (5 + (i % 4) * 2),
  }));
  return {
    duration: 760,
    draw(ctx, t) {
      ctx.save();
      ctx.translate(x + 0.5, y + 0.4);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        const r = easeOut(t) * 0.72;
        ctx.globalAlpha = Math.max(0, 1 - t * 1.05);
        shape(ctx, i % 2 ? '#d9b98a' : '#f0dbb4', () =>
          ellipse(ctx, Math.cos(a) * r, Math.sin(a) * r * 0.8, 0.24 * (1 - t * 0.4), 0.22 * (1 - t * 0.4)), 0.028);
      }
      if (t < 0.55) {
        const k = easeOut(t / 0.55);
        ctx.globalAlpha = t < 0.4 ? 1 : (0.55 - t) / 0.15;
        burst(ctx, '#e2521d', 11, 0.45 + k * 0.5, 0.3 + k * 0.3, 0.2);
        burst(ctx, '#ffb02e', 9, 0.32 + k * 0.38, 0.2 + k * 0.22, 0.7);
        burst(ctx, '#fff6c9', 8, 0.18 + k * 0.22, 0.12 + k * 0.12, 0);
      }
      ctx.globalAlpha = Math.min(1, (1 - t) * 2.5);
      for (const p of pieces) {
        const d = easeOut(t) * p.reach;
        ctx.save();
        ctx.translate(Math.cos(p.angle) * d, Math.sin(p.angle) * d * 0.8 - Math.sin(t * Math.PI) * 0.3);
        ctx.rotate(p.angle + t * p.spin);
        shape(ctx, p.color, () => ctx.roundRect(-0.1, -0.03, 0.2, 0.06, 0.02), 0.02);
        ctx.restore();
      }
      ctx.restore();
    },
  };
}

/** The classic cartoon dust-up when a monster reaches the explorer. */
export function scuffle({ x, y }: Cell): Effect {
  return {
    duration: 620,
    draw(ctx, t) {
      ctx.save();
      ctx.translate(x + 0.5, y + 0.42);
      const grow = Math.min(1, t * 5);
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + t * 9;
        const r = 0.24 * grow;
        shape(ctx, i % 2 ? '#e8cfa0' : '#fbeccb', () =>
          ellipse(ctx, Math.cos(a) * r, Math.sin(a) * r * 0.8, 0.21 * grow, 0.19 * grow), 0.028);
      }
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 - t * 6;
        ctx.save();
        ctx.translate(Math.cos(a) * 0.5 * grow, Math.sin(a) * 0.42 * grow);
        burst(ctx, i % 2 ? COLORS.gold : '#e2521d', 5, 0.12, 0.05, a);
        ctx.restore();
      }
      ctx.restore();
    },
  };
}

/** The ankh rising out of the explorer's hands. */
export function keyPickup({ x, y }: Cell): Effect {
  return {
    duration: 520,
    draw(ctx, t) {
      ctx.save();
      ctx.translate(x + 0.5, y + 0.1 - easeOut(t) * 0.45);
      ctx.globalAlpha = Math.min(1, (1 - t) * 3);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + t;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 0.28, Math.sin(a) * 0.28);
        ctx.lineTo(Math.cos(a) * (0.32 + t * 0.2), Math.sin(a) * (0.32 + t * 0.2));
        ctx.strokeStyle = i % 2 ? COLORS.gold : INK;
        ctx.lineWidth = 0.03;
        ctx.stroke();
      }
      drawAnkh(ctx, 1.1);
      ctx.restore();
    },
  };
}
