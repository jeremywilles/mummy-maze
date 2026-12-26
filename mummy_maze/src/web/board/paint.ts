/** Shared colours and drawing helpers. All board drawing uses cell units: 1 = one square. */
export const INK = '#33190f';

export const COLORS = {
  floor: ['#bf9059', '#b98a54', '#c4965f', '#b5854f'],
  floorLine: '#8f6236',
  wallTop: '#f3d397',
  wallTopEdge: '#ffe9bd',
  wallFront: '#934f2b',
  wallJoint: '#7f4826',
  rock: '#5a3822',
  rockFace: '#84532f',
  daylight: '#fff3c4',
  gold: '#f5bd35',
  goldDark: '#b97a14',
  lapis: '#2c5aa8',
  lapisDark: '#1d3d78',
  faience: '#2fa79b',
  iron: '#5b6470',
  ironLight: '#96a1ad',
} as const;

export type Ctx = CanvasRenderingContext2D;

/** Fills a path, then outlines it in ink for the cartoon look. */
export function shape(ctx: Ctx, fill: string, path: () => void, outline = 0.026): void {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline > 0) stroke(ctx, INK, outline);
}

export function stroke(ctx: Ctx, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function line(ctx: Ctx, color: string, width: number, ...points: [number, number][]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  stroke(ctx, color, width);
}

export function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ctx.moveTo(x + rx, y);
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

export function shadow(ctx: Ctx, rx: number, ry: number): void {
  ctx.beginPath();
  ellipse(ctx, 0, 0, rx, ry);
  ctx.fillStyle = 'rgba(51, 25, 15, 0.35)';
  ctx.fill();
}

/** Stable pseudo-random value in [0, 1) for a tile, so decoration never flickers. */
export function noise(x: number, y: number, salt = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}
