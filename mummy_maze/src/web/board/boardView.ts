import { dirBetween } from '../../core/grid.js';
import type { Cell, Dir, GameEvent, GameState, MonsterKind } from '../../core/types.js';
import { playSound } from '../audio.js';
import { type Effect, explosion, keyPickup, scuffle } from './effects.js';
import type { Ctx } from './paint.js';
import { drawAnkh, drawExplorer, drawMonster, type Pose } from './sprites.js';
import { drawGate, drawGround, drawScorch, drawTorch, drawWallRow, type Margins, marginsFor, torchColumns } from './tiles.js';

type Actor = { pos: Cell; facing: Dir; walk: number; visible: boolean; scale: number };
type MonsterActor = Actor & { id: string; kind: MonsterKind };

/** What is on screen right now. Lags behind the game state while a turn plays back. */
type Scene = {
  state: GameState;
  player: Actor;
  monsters: MonsterActor[];
  scorches: Cell[];
  keyVisible: boolean;
  gateOpen: number;
};

type Tween = { start: number; duration: number; apply: (t: number) => void; done: (finished: boolean) => void };

const SCRAP_COLOR: Record<MonsterKind, string> = {
  whiteMummy: '#f6efd9',
  redMummy: '#cf4a2f',
  whiteScorpion: '#efe4c6',
  redScorpion: '#c23b26',
};

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** Draws a game on a canvas and plays turns back. Never decides rules. */
export class BoardView {
  private readonly ctx: Ctx;
  private readonly ground = document.createElement('canvas');
  private readonly resize: ResizeObserver;
  private scene: Scene | null = null;
  private tweens: Tween[] = [];
  private effects: { effect: Effect; start: number }[] = [];
  private shakeUntil = 0;
  /** Pixels per cell on the canvas backing store. */
  private scale = 0;
  private margins: Margins = { top: 0, right: 0, bottom: 0, left: 0 };
  private groundStale = true;
  private frame = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(canvas);
    const loop = (now: number) => {
      this.draw(now);
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    this.cancel();
  }

  /** Jumps straight to a state, abandoning any playback in progress. */
  show(state: GameState): void {
    this.cancel();
    const previous = this.scene;
    const newLevel = previous?.state.vWalls !== state.vWalls;
    this.scene = {
      state,
      player: {
        pos: state.player,
        facing: newLevel ? 'DOWN' : previous!.player.facing,
        walk: 0,
        visible: state.status === 'playing',
        scale: 1,
      },
      monsters: state.monsters.map((m, i) => ({
        id: m.id,
        kind: m.kind,
        pos: m.pos,
        facing: newLevel ? (dirBetween(m.pos, state.player) ?? 'DOWN') : previous!.monsters[i]!.facing,
        walk: 0,
        visible: m.alive,
        scale: 1,
      })),
      scorches: state.monsters.filter((m) => !m.alive).map((m) => m.pos),
      keyVisible: state.key !== null,
      gateOpen: state.hasKey ? 1 : 0,
    };
    if (newLevel) {
      this.margins = marginsFor(state);
      const { width, height } = this.extent();
      this.canvas.style.aspectRatio = `${width} / ${height}`;
      this.groundStale = true;
      this.fit();
    }
  }

  /**
   * Plays a turn's events in order, ending on `result`. Resolves false if a call
   * to `show` cut it short, in which case the caller must not act on the turn.
   */
  async play(events: readonly GameEvent[], result: GameState, stepMs: number): Promise<boolean> {
    const scene = this.scene!;
    for (const event of events) {
      if (!(await this.playEvent(scene, event, stepMs))) return false;
    }
    scene.state = result;
    return true;
  }

  /** The grid cell under a screen point. May be off the board. */
  cellAt(clientX: number, clientY: number): Cell {
    const rect = this.canvas.getBoundingClientRect();
    const cell = rect.width / this.extent().width;
    return {
      x: Math.floor((clientX - rect.left) / cell - this.margins.left),
      y: Math.floor((clientY - rect.top) / cell - this.margins.top),
    };
  }

  /** Size of the whole picture, margins included, in cells. */
  private extent(): { width: number; height: number } {
    const { size } = this.scene!.state;
    const { top, right, bottom, left } = this.margins;
    return { width: size + left + right, height: size + top + bottom };
  }

  private async playEvent(scene: Scene, event: GameEvent, stepMs: number): Promise<boolean> {
    switch (event.type) {
      case 'playerMoved':
        playSound('step');
        return this.move(scene.player, event.from, event.to, stepMs);

      case 'monsterMoved': {
        const monster = scene.monsters.find((m) => m.id === event.id)!;
        playSound('monsterStep');
        return this.move(monster, event.from, event.to, stepMs);
      }

      case 'monstersCollided': {
        const pair = scene.monsters.filter((m) => event.ids.includes(m.id));
        for (const m of pair) m.visible = false;
        scene.scorches.push(event.at);
        playSound('explode');
        this.shakeUntil = performance.now() + 380;
        return this.effect(explosion(event.at, pair.map((m) => SCRAP_COLOR[m.kind])));
      }

      case 'keyTaken':
        playSound('key');
        scene.keyVisible = false;
        void this.effect(keyPickup(event.at));
        return this.tween(320, (t) => (scene.gateOpen = t));

      case 'trapped':
        playSound('trap');
        return this.tween(360, (t) => {
          scene.player.scale = 1 - t;
          scene.player.visible = t < 1;
        });

      case 'caught':
        playSound('caught');
        scene.player.visible = false;
        return this.effect(scuffle(event.at));

      case 'won':
        playSound('win');
        return this.tween(260, (t) => {
          scene.player.scale = 1 - t * 0.6;
          scene.player.visible = t < 1;
        });
    }
  }

  private move(actor: Actor, from: Cell, to: Cell, ms: number): Promise<boolean> {
    actor.facing = dirBetween(from, to) ?? actor.facing;
    return this.tween(ms, (t) => {
      actor.walk = t < 1 ? t : 0;
      actor.pos = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    });
  }

  private tween(duration: number, apply: (t: number) => void): Promise<boolean> {
    return new Promise((done) => {
      this.tweens.push({ start: performance.now(), duration, apply, done });
    });
  }

  private effect(effect: Effect): Promise<boolean> {
    this.effects.push({ effect, start: performance.now() });
    return this.tween(effect.duration, () => {});
  }

  private cancel(): void {
    const stopped = this.tweens;
    this.tweens = [];
    this.effects = [];
    this.shakeUntil = 0;
    for (const t of stopped) t.done(false);
  }

  private fit(): void {
    if (!this.scene) return;
    const { width, height } = this.extent();
    const scale = (this.canvas.clientWidth * devicePixelRatio) / width;
    if (scale === 0 || (scale === this.scale && !this.groundStale)) return;
    this.scale = scale;
    for (const c of [this.canvas, this.ground]) {
      c.width = Math.round(scale * width);
      c.height = Math.round(scale * height);
    }
    const g = this.ground.getContext('2d')!;
    this.toCellUnits(g);
    drawGround(g, this.scene.state);
    this.groundStale = false;
    this.draw(performance.now());
  }

  private toCellUnits(ctx: Ctx): void {
    ctx.setTransform(this.scale, 0, 0, this.scale, this.margins.left * this.scale, this.margins.top * this.scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'butt';
  }

  private draw(now: number): void {
    for (const tween of [...this.tweens]) {
      const t = Math.min(1, Math.max(0, (now - tween.start) / tween.duration));
      tween.apply(t);
      if (t === 1) {
        this.tweens = this.tweens.filter((x) => x !== tween);
        tween.done(true);
      }
    }
    const { scene, ctx } = this;
    if (!scene || this.groundStale) return;
    const time = reducedMotion.matches ? 0 : now / 1000;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.ground, 0, 0);
    this.toCellUnits(ctx);
    if (now < this.shakeUntil && !reducedMotion.matches) {
      const force = ((this.shakeUntil - now) / 380) * 0.07;
      ctx.translate(Math.sin(now * 0.09) * force, Math.cos(now * 0.13) * force);
    }

    const { state } = scene;
    for (const x of torchColumns(state)) drawTorch(ctx, x, state.size, time);
    for (const cell of scene.scorches) drawScorch(ctx, cell);
    if (scene.keyVisible && state.key) {
      ctx.save();
      ctx.translate(state.key.x + 0.5, state.key.y + 0.5 + Math.sin(time * 2.5) * 0.03);
      drawAnkh(ctx, 1.25);
      ctx.restore();
    }

    // Back to front, so figures stand behind the walls in front of them.
    const actors = [...scene.monsters, scene.player].filter((a) => a.visible);
    for (let y = 0; y < state.size; y++) {
      drawWallRow(ctx, state, y);
      if (state.gate && gateRow(state) === y) drawGate(ctx, state.gate, scene.gateOpen);
      for (const a of actors) {
        const row = Math.min(state.size - 1, Math.max(0, Math.round(a.pos.y)));
        if (row === y) drawActor(ctx, a, time);
      }
    }

    this.effects = this.effects.filter(({ effect, start }) => now - start < effect.duration);
    for (const { effect, start } of this.effects) {
      effect.draw(ctx, Math.max(0, (now - start) / effect.duration));
    }
  }
}

function gateRow({ gate }: GameState): number {
  return gate!.cell.y + (gate!.dir === 'DOWN' ? 1 : 0);
}

function drawActor(ctx: Ctx, actor: Actor | MonsterActor, time: number): void {
  const pose: Pose = { facing: actor.facing, walk: actor.walk, time };
  ctx.save();
  ctx.translate(actor.pos.x + 0.5, actor.pos.y + 0.84);
  ctx.scale(actor.scale * 0.95, actor.scale * 0.95);
  if ('kind' in actor) drawMonster(ctx, actor.kind, pose);
  else drawExplorer(ctx, pose);
  ctx.restore();
}
