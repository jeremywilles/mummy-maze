import { Cell, GameEvent, GameState } from '../core/types.js';
import { playSound } from './audio.js';
import { render, RenderOverrides } from './canvasRenderer.js';

function cloneForDisplay(state: GameState): GameState {
  return { ...state, monsters: state.monsters.map((m) => ({ ...m })) };
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function animateMove(
  ctx: CanvasRenderingContext2D,
  working: GameState,
  cellSize: number,
  durationMs: number,
  entity: 'player' | (string & {}),
  from: Cell,
  to: Cell,
): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    function frame(now: number): void {
      const t = durationMs <= 0 ? 1 : Math.min(1, (now - start) / durationMs);
      const pos = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      const overrides: RenderOverrides =
        entity === 'player' ? { player: pos } : { monsters: { [entity]: pos } };
      render(ctx, working, cellSize, overrides);
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        resolve();
      }
    }
    requestAnimationFrame(frame);
  });
}

/**
 * Plays a turn's events back sequentially onto the canvas. Only movement
 * events are interpolated; flag events (key pickup, collisions) update the
 * working display state instantly so later movement in the same turn
 * (e.g. a monster crossing a gate the key just opened) renders correctly.
 * Returns the resolved display state (should match the caller's final
 * GameState — the caller still holds that as the source of truth).
 */
export async function playEvents(
  ctx: CanvasRenderingContext2D,
  cellSize: number,
  baseState: GameState,
  events: GameEvent[],
  getDurationMs: () => number,
): Promise<GameState> {
  const working = cloneForDisplay(baseState);

  for (const event of events) {
    switch (event.type) {
      case 'playerMoved':
        playSound('step');
        await animateMove(ctx, working, cellSize, getDurationMs(), 'player', event.from, event.to);
        working.player = event.to;
        break;

      case 'monsterMoved':
        playSound('monsterStep');
        await animateMove(ctx, working, cellSize, getDurationMs(), event.id, event.from, event.to);
        working.monsters = working.monsters.map((m) =>
          m.id === event.id ? { ...m, pos: event.to } : m,
        );
        break;

      case 'monstersCollided':
        playSound('collide');
        working.monsters = working.monsters.map((m) =>
          (event.ids as string[]).includes(m.id) ? { ...m, alive: false } : m,
        );
        render(ctx, working, cellSize);
        await wait(getDurationMs() * 0.4);
        break;

      case 'keyTaken':
        playSound('key');
        working.hasKey = true;
        working.key = null;
        render(ctx, working, cellSize);
        break;

      case 'trapped':
        playSound('trap');
        break;

      case 'caught':
        playSound('caught');
        break;

      case 'won':
        playSound('win');
        break;
    }
  }

  return working;
}
