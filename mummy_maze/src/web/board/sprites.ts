import type { Dir, MonsterKind } from '../../core/types.js';
import { COLORS, type Ctx, ellipse, INK, line, shadow, shape, stroke } from './paint.js';

/** How a figure is posed. The origin is the ground between its feet. */
export type Pose = {
  facing: Dir;
  /** Progress through the current step, 0..1. 0 when standing. */
  walk: number;
  /** Seconds, for idle movement. */
  time: number;
};

export function drawExplorer(ctx: Ctx, pose: Pose): void {
  const { facing, walk, time } = pose;
  const side = facing === 'LEFT' || facing === 'RIGHT';
  const back = facing === 'UP';
  const swing = Math.sin(walk * Math.PI * 2);
  const bob = Math.abs(Math.sin(walk * Math.PI)) * 0.04 + Math.sin(time * 2.4) * 0.006;

  shadow(ctx, 0.23, 0.08);
  ctx.save();
  if (facing === 'LEFT') ctx.scale(-1, 1);

  for (const s of [-1, 1]) {
    const x = side ? s * swing * 0.09 : s * 0.075;
    const lift = side ? 0 : Math.max(0, s * swing) * 0.06;
    shape(ctx, '#c9a368', () => ctx.roundRect(x - 0.055, -0.22 - lift, 0.11, 0.16, 0.03));
    shape(ctx, '#5b3320', () => ctx.roundRect(x - 0.065, -0.09 - lift, side ? 0.16 : 0.13, 0.09, 0.035));
  }

  ctx.translate(0, -bob);
  const arm = (x: number, y: number) =>
    shape(ctx, COLORS.lapis, () => ctx.roundRect(x - 0.045, y, 0.09, 0.19, 0.045));
  if (!side) {
    arm(-0.18, -0.43 + swing * 0.025);
    arm(0.18, -0.43 - swing * 0.025);
  }
  shape(ctx, COLORS.lapis, () => ctx.roundRect(-0.155, -0.46, 0.31, 0.28, 0.08));
  shape(ctx, '#6d3f22', () => ctx.rect(-0.155, -0.235, 0.31, 0.05), 0.018);
  if (back) {
    shape(ctx, '#8b5a2f', () => ctx.roundRect(-0.12, -0.45, 0.24, 0.2, 0.05));
    line(ctx, '#5b3320', 0.024, [-0.12, -0.36], [0.12, -0.36]);
  } else {
    line(ctx, '#6d3f22', 0.035, [-0.12, -0.45], [0.11, -0.24]);
    shape(ctx, COLORS.gold, () => ctx.rect(side ? 0.08 : -0.03, -0.235, 0.06, 0.05), 0.014);
  }
  if (side) arm(swing * 0.05, -0.41);

  shape(ctx, '#efb688', () => ellipse(ctx, 0, -0.57, 0.15, 0.145));
  if (!back) {
    const eyes = side ? [0.075] : [-0.055, 0.055];
    ctx.fillStyle = INK;
    for (const x of eyes) {
      ctx.beginPath();
      ellipse(ctx, x, -0.555, 0.018, 0.026);
      ctx.fill();
    }
    ctx.beginPath();
    ellipse(ctx, side ? 0.1 : 0, -0.49, side ? 0.05 : 0.07, 0.022);
    ctx.fillStyle = '#8a4a22';
    ctx.fill();
  }

  shape(ctx, '#fbf0d2', () => {
    ctx.moveTo(-0.175, -0.61);
    ctx.bezierCurveTo(-0.17, -0.86, 0.17, -0.86, 0.175, -0.61);
    ctx.closePath();
  });
  line(ctx, COLORS.faience, 0.045, [-0.165, -0.645], [0.165, -0.645]);
  shape(ctx, '#fbf0d2', () => ellipse(ctx, side ? 0.03 : 0, -0.608, 0.24, 0.05));
  shape(ctx, COLORS.gold, () => ellipse(ctx, 0, -0.8, 0.028, 0.02), 0.016);
  ctx.restore();
}

type MummyLook = { linen: string; shade: string; eye: string; crowned: boolean };

const MUMMY_LOOK = {
  whiteMummy: { linen: '#f6efd9', shade: '#c4b48c', eye: '#7df0d8', crowned: false },
  redMummy: { linen: '#cf4a2f', shade: '#842414', eye: '#ffe25a', crowned: true },
} as const satisfies Record<string, MummyLook>;

/** The red mummy also wears a striped royal headcloth, so the two never differ by colour alone. */
function drawMummy(ctx: Ctx, look: MummyLook, { facing, walk, time }: Pose): void {
  const side = facing === 'LEFT' || facing === 'RIGHT';
  const back = facing === 'UP';
  const swing = Math.sin(walk * Math.PI * 2);
  const sway = Math.sin(time * 1.7) * 0.012;

  shadow(ctx, 0.25, 0.085);
  ctx.save();
  if (facing === 'LEFT') ctx.scale(-1, 1);

  const wrapped = (path: () => void, x: number, y: number, w: number, h: number, tilt: number) => {
    shape(ctx, look.linen, path);
    ctx.save();
    ctx.beginPath();
    path();
    ctx.clip();
    for (let ly = y; ly < y + h + 0.06; ly += 0.062) {
      line(ctx, look.shade, 0.017, [x, ly], [x + w, ly + tilt]);
    }
    ctx.restore();
    ctx.beginPath();
    path();
    stroke(ctx, INK, 0.026);
  };

  for (const s of [-1, 1]) {
    const x = side ? s * swing * 0.09 : s * 0.085;
    const lift = side ? 0 : Math.max(0, s * swing) * 0.06;
    wrapped(() => ctx.roundRect(x - 0.07, -0.22 - lift, 0.14, 0.22, 0.05), x - 0.07, -0.2 - lift, 0.14, 0.2, 0.03);
  }

  ctx.rotate(sway + (side ? 0.05 : 0));
  ctx.translate(0, -Math.abs(Math.sin(walk * Math.PI)) * 0.03);

  const arms = () => {
    if (side) {
      for (const dy of [0, 0.055]) {
        wrapped(() => ctx.roundRect(0.02, -0.45 + dy + sway, 0.32, 0.095, 0.045), 0.02, -0.5, 0.32, 0.2, 0.1);
      }
    } else {
      for (const s of [-1, 1]) {
        const x = s * 0.2 - 0.055;
        const top = back ? -0.52 : -0.44;
        wrapped(() => ctx.roundRect(x, top + s * sway, 0.11, 0.24, 0.05), x, top, 0.11, 0.24, 0.03);
      }
    }
  };

  if (back || side) arms();
  wrapped(() => ctx.roundRect(-0.18, -0.5, 0.36, 0.34, 0.11), -0.18, -0.48, 0.36, 0.34, 0.05);
  if (side) arms();

  if (look.crowned) {
    shape(ctx, COLORS.gold, () => {
      ctx.moveTo(-0.15, -0.8);
      ctx.quadraticCurveTo(0, -0.93, 0.15, -0.8);
      ctx.lineTo(0.25, -0.42);
      ctx.lineTo(-0.25, -0.42);
      ctx.closePath();
    });
    for (const s of [-1, 1]) {
      for (const y of [-0.66, -0.57, -0.48]) {
        line(ctx, COLORS.lapisDark, 0.034, [s * 0.145, y - 0.02], [s * (0.2 + (y + 0.66) * 0.2), y]);
      }
    }
  }

  if (!(back && look.crowned)) {
    wrapped(() => ellipse(ctx, 0, -0.63, 0.165, 0.17), -0.17, -0.8, 0.34, 0.36, -0.05);
  } else {
    for (const y of [-0.76, -0.67, -0.58, -0.49]) {
      line(ctx, COLORS.lapisDark, 0.034, [-0.14, y], [0.14, y]);
    }
  }

  if (!back) {
    shape(ctx, INK, () => ctx.roundRect(side ? 0 : -0.125, -0.68, side ? 0.16 : 0.25, 0.09, 0.04), 0);
    ctx.save();
    ctx.shadowColor = look.eye;
    ctx.shadowBlur = 8;
    ctx.fillStyle = look.eye;
    for (const x of side ? [0.09] : [-0.06, 0.06]) {
      ctx.beginPath();
      ellipse(ctx, x, -0.635, 0.03, 0.03);
      ctx.fill();
    }
    ctx.restore();
    if (look.crowned) {
      shape(ctx, COLORS.gold, () => ctx.roundRect(-0.165, -0.765, 0.33, 0.055, 0.02), 0.02);
      shape(ctx, COLORS.faience, () => ellipse(ctx, side ? 0.12 : 0, -0.785, 0.03, 0.045), 0.018);
    }
  }

  if (!look.crowned) {
    const flap = Math.sin(time * 3) * 0.03 - walk * 0.03;
    ctx.beginPath();
    ctx.moveTo(-0.12, -0.74);
    ctx.quadraticCurveTo(-0.25, -0.77 + flap, -0.29, -0.65 + flap);
    stroke(ctx, INK, 0.07);
    stroke(ctx, look.linen, 0.036);
  }
  if (!side && !back) arms();
  ctx.restore();
}

type ScorpionLook = { shell: string; plate: string; striped: boolean };

const SCORPION_LOOK = {
  whiteScorpion: { shell: '#efe4c6', plate: '#b5a57e', striped: false },
  redScorpion: { shell: '#c23b26', plate: '#4a120c', striped: true },
} as const satisfies Record<string, ScorpionLook>;

const HEADING: Record<Dir, number> = { RIGHT: 0, DOWN: Math.PI / 2, LEFT: Math.PI, UP: -Math.PI / 2 };

/** Seen from above and turned to face its heading, unlike the upright figures. */
function drawScorpion(ctx: Ctx, look: ScorpionLook, { facing, walk, time }: Pose): void {
  const scuttle = Math.sin(walk * Math.PI * 6);
  ctx.save();
  ctx.translate(0, -0.2);
  ctx.beginPath();
  ellipse(ctx, 0, 0.07, 0.27, 0.2);
  ctx.fillStyle = 'rgba(51, 25, 15, 0.3)';
  ctx.fill();
  ctx.rotate(HEADING[facing]);

  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = -0.12 + i * 0.075;
      const kick = scuttle * (i % 2 ? 0.03 : -0.03) * s;
      const leg: [number, number][] = [[x, s * 0.08], [x + kick, s * 0.2], [x - 0.035 + kick, s * 0.27]];
      line(ctx, INK, 0.06, ...leg);
      line(ctx, look.shell, 0.028, ...leg);
    }
    const snap = Math.sin(time * 2.2 + s) * 0.02;
    const claw: [number, number][] = [[0.13, s * 0.08], [0.22, s * 0.18], [0.3, s * 0.16]];
    line(ctx, INK, 0.085, ...claw);
    line(ctx, look.shell, 0.045, ...claw);
    shape(ctx, look.shell, () => {
      ctx.moveTo(0.27, s * 0.13);
      ctx.quadraticCurveTo(0.31, s * 0.25, 0.43, s * (0.17 + snap));
      ctx.lineTo(0.36, s * 0.145);
      ctx.lineTo(0.43, s * (0.09 - snap));
      ctx.quadraticCurveTo(0.33, s * 0.05, 0.27, s * 0.13);
    }, 0.022);
  }

  const wag = Math.sin(time * 1.9) * 0.05;
  for (let i = 0; i < 5; i++) {
    const a = i / 4;
    const x = -0.2 - Math.sin(a * 2.4) * 0.17;
    const y = (1 - Math.cos(a * 2.4)) * 0.1 + wag * a;
    shape(ctx, look.striped && i % 2 ? look.plate : look.shell, () => ellipse(ctx, x, y, 0.062 - a * 0.012, 0.055 - a * 0.01), 0.022);
    if (i === 4) {
      shape(ctx, COLORS.gold, () => {
        ctx.moveTo(x + 0.01, y - 0.045);
        ctx.lineTo(x + 0.14, y + 0.02);
        ctx.lineTo(x + 0.01, y + 0.045);
        ctx.closePath();
      }, 0.02);
    }
  }

  shape(ctx, look.shell, () => ellipse(ctx, 0, 0, 0.21, 0.125));
  for (const x of [-0.11, -0.035, 0.04]) {
    line(ctx, look.plate, look.striped ? 0.036 : 0.018, [x, -0.095], [x - 0.02, 0], [x, 0.095]);
  }
  ctx.fillStyle = INK;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ellipse(ctx, 0.14, s * 0.04, 0.02, 0.02);
    ctx.fill();
  }
  ctx.restore();
}

export function drawMonster(ctx: Ctx, kind: MonsterKind, pose: Pose): void {
  switch (kind) {
    case 'whiteMummy':
    case 'redMummy':
      return drawMummy(ctx, MUMMY_LOOK[kind], pose);
    case 'whiteScorpion':
    case 'redScorpion':
      return drawScorpion(ctx, SCORPION_LOOK[kind], pose);
  }
}

/** The golden ankh. Origin at its centre. */
export function drawAnkh(ctx: Ctx, scale = 1): void {
  ctx.save();
  ctx.scale(scale, scale);
  const trace = () => {
    ctx.beginPath();
    ctx.ellipse(0, -0.12, 0.075, 0.1, 0, 0, Math.PI * 2);
    ctx.moveTo(0, -0.02);
    ctx.lineTo(0, 0.24);
    ctx.moveTo(-0.13, 0.04);
    ctx.lineTo(0.13, 0.04);
  };
  ctx.lineCap = 'round';
  trace();
  stroke(ctx, INK, 0.115);
  trace();
  stroke(ctx, COLORS.gold, 0.065);
  trace();
  stroke(ctx, '#ffe79a', 0.02);
  ctx.restore();
}
