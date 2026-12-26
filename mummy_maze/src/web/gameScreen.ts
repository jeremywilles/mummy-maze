import { CHAPTERS } from '../campaign/chapters.js';
import { LEVELS } from '../campaign/levels.generated.js';
import type { CampaignLevel } from '../campaign/plan.js';
import type { Action, MonsterKind } from '../core/types.js';
import { GameSession } from '../game/session.js';
import { playSound, setMuted } from './audio.js';
import { BoardView } from './board/boardView.js';
import { drawAnkh, drawMonster } from './board/sprites.js';
import { drawTrap } from './board/tiles.js';
import { button, el, toggle } from './dom.js';
import { type Command, listenForKeys, listenForTouch } from './input.js';
import type { Settings } from './storage.js';

export type GameOptions = {
  level: CampaignLevel;
  best: number | undefined;
  settings: Settings;
  onSettings: (settings: Settings) => void;
  /** Called the moment the level is won. Returns the best score, and whether this win improved it. */
  onWin: (moves: number, usedUndo: boolean) => { best: number; newBest: boolean };
  onPlay: (id: string) => void;
  onMap: () => void;
};

const STEP_MS = { normal: 170, fast: 70 };

const MONSTER_NOTES: Record<MonsterKind, { name: string; rule: string }> = {
  whiteMummy: { name: 'White mummy', rule: 'Takes 2 steps. Chases you sideways first.' },
  redMummy: { name: 'Red mummy', rule: 'Takes 2 steps. Chases you up and down first.' },
  whiteScorpion: { name: 'White scorpion', rule: 'Takes 1 step. Chases you sideways first.' },
  redScorpion: { name: 'Red scorpion', rule: 'Takes 1 step. Chases you up and down first.' },
};

export function gameScreen(options: GameOptions): { element: HTMLElement; destroy: () => void } {
  const { level, onWin, onPlay, onMap } = options;
  let { settings } = options;
  const chapter = CHAPTERS.find((c) => c.id === level.chapter)!;
  const number = LEVELS.indexOf(level) + 1;
  const next = LEVELS[number];

  const session = new GameSession(level);
  let playing = false;
  let buffered: Action | null = null;

  const canvas = el('canvas', { class: 'board', 'aria-label': `The chamber: ${level.name}` });
  const board = new BoardView(canvas);
  const moves = el('dd', {}, '0');
  const best = el('dd', {}, String(options.best ?? '–'));
  const result = el('div', { class: 'result', role: 'status' });
  const undoButton = button('Undo', () => command('UNDO'), { title: 'Z' });
  const restartButton = button('Restart', () => command('RESTART'), { title: 'R' });

  function refresh(): void {
    moves.textContent = String(session.state.turn);
    undoButton.disabled = !session.canUndo;
    restartButton.disabled = session.state.turn === 0;
  }

  async function act(action: Action): Promise<void> {
    if (playing) {
      buffered = action;
      return;
    }
    const events = session.act(action);
    if (!events) return;
    // Save a win now, not after the animation, so leaving early can't lose it.
    const { state } = session;
    const win = state.status === 'won' ? onWin(state.turn, session.usedUndo) : null;

    playing = true;
    refresh();
    const finished = await board.play(events, state, settings.fast ? STEP_MS.fast : STEP_MS.normal);
    if (!finished) return; // undo, restart or leaving took over
    playing = false;

    if (win) {
      best.textContent = String(win.best);
      showWin(win.newBest);
    } else if (state.status === 'lost') showLoss();
    else if (buffered) {
      const action = buffered;
      buffered = null;
      void act(action);
    }
  }

  /** Undo and restart work mid-animation: `show` cancels whatever is playing. */
  function rewind(): void {
    playing = false;
    buffered = null;
    result.replaceChildren();
    result.className = 'result';
    board.show(session.state);
    refresh();
  }

  function command(c: Command): void {
    switch (c) {
      case 'UNDO':
        if (session.undo()) rewind();
        return;
      case 'RESTART':
        session.restart();
        return rewind();
      case 'NEXT':
        if (session.state.status === 'won' && !playing) next ? onPlay(next.id) : onMap();
        return;
      case 'MAP':
        return onMap();
      default:
        void act(c);
    }
  }

  function showResult(kind: 'won' | 'lost', title: string, detail: string, ...actions: HTMLElement[]): void {
    result.className = `result ${kind}`;
    result.replaceChildren(el('h2', {}, title), el('p', {}, detail), el('div', { class: 'actions' }, ...actions));
  }

  function showWin(newBest: boolean): void {
    const { turn } = session.state;
    const notes = [`${turn} moves`];
    notes.push(turn <= level.parMoves ? 'at par, the fewest possible' : `par is ${level.parMoves}`);
    if (newBest) notes.push('new best');
    if (!session.usedUndo) notes.push('no undo');
    showResult('won', 'Escaped!', notes.join(' · '),
      button(next ? 'Next chamber' : 'Back to the pyramid', () => command('NEXT'), { class: 'primary' }),
      button('Play again', () => command('RESTART')),
    );
  }

  function showLoss(): void {
    const trap = session.state.lossReason === 'trap';
    showResult('lost', trap ? 'Into the pit' : 'Caught!',
      trap ? 'Monsters walk over the spikes. You cannot.' : 'Take the last move back, or start over.',
      button('Undo', () => command('UNDO'), { class: 'primary' }),
      button('Restart', () => command('RESTART')),
    );
  }

  const change = (patch: Partial<Settings>) => {
    settings = { ...settings, ...patch };
    options.onSettings(settings);
  };

  const element = el('main', { class: 'game' },
    el('header', { class: 'game-header' },
      button('Map', onMap, { title: 'Esc' }),
      el('div', { class: 'heading' },
        el('h1', {}, level.name),
        el('p', {}, `${chapter.title} · chamber ${number} of ${LEVELS.length}`),
      ),
      el('div', { class: 'toggles' },
        toggle('Fast', settings.fast, (fast) => change({ fast })),
        toggle('Sound', !settings.muted, (on) => {
          setMuted(!on);
          change({ muted: !on });
          if (on) playSound('key');
        }),
      ),
    ),
    el('div', { class: 'stage' }, canvas, result),
    el('aside', { class: 'panel' },
      LEVELS.find((l) => l.chapter === chapter.id) === level ? el('p', { class: 'lesson' }, chapter.lesson) : null,
      el('dl', { class: 'score' },
        el('div', {}, el('dt', {}, 'Moves'), moves),
        el('div', {}, el('dt', {}, 'Par'), el('dd', {}, String(level.parMoves))),
        el('div', {}, el('dt', {}, 'Best'), best),
      ),
      el('div', { class: 'controls' }, undoButton, restartButton, button('Wait', () => command('WAIT'), { title: 'Space' })),
      el('ul', { class: 'legend' }, ...legend(level)),
      el('details', { class: 'keys' },
        el('summary', {}, 'Controls'),
        el('p', {}, 'Arrows or WASD to move, Space to wait, Z to undo, R to restart. On touch, swipe or tap a square beside you. A monster that cannot go its first way tries the other.'),
      ),
    ),
  );

  board.show(session.state);
  refresh();
  listenForTouch(canvas, (x, y) => board.cellAt(x, y), () => session.state.player, (a) => void act(a));
  const stopKeys = listenForKeys(command);
  return {
    element,
    destroy() {
      stopKeys();
      board.destroy();
    },
  };
}

function legend(level: CampaignLevel): HTMLElement[] {
  const kinds = new Map<MonsterKind, number>();
  for (const { kind } of level.monsters) kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  const rows = [...kinds].map(([kind, count]) => {
    const { name, rule } = MONSTER_NOTES[kind];
    return row(count > 1 ? `${name} ×${count}` : name, rule, (ctx) => {
      ctx.translate(0.5, kind.endsWith('Mummy') ? 0.97 : 0.72);
      drawMonster(ctx, kind, { facing: kind.endsWith('Mummy') ? 'DOWN' : 'RIGHT', walk: 0, time: 0 });
    });
  });
  if (level.traps.length > 0) {
    rows.push(row('Spikes', 'Deadly to you, not to them.', (ctx) => drawTrap(ctx, { x: 0, y: 0 })));
  }
  if (level.key) {
    rows.push(row('Golden ankh', 'Opens the gate.', (ctx) => {
      ctx.translate(0.5, 0.46);
      drawAnkh(ctx, 1.7);
    }));
  }
  return rows;
}

function row(name: string, rule: string, draw: (ctx: CanvasRenderingContext2D) => void): HTMLElement {
  const icon = el('canvas', { width: '112', height: '112', 'aria-hidden': 'true' });
  const ctx = icon.getContext('2d')!;
  ctx.scale(112, 112);
  ctx.lineJoin = 'round';
  draw(ctx);
  return el('li', {}, icon, el('div', {}, el('strong', {}, name), el('span', {}, rule)));
}
