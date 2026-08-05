import readline from 'node:readline';
import { loadLevel } from '../core/levels.js';
import { renderAscii } from '../core/render.js';
import { step } from '../core/step.js';
import { Action, GameState } from '../core/types.js';
import { level001 } from '../levels/level-001.js';

const KEY_MAP: Record<string, Action> = {
  w: 'UP',
  a: 'LEFT',
  s: 'DOWN',
  d: 'RIGHT',
  ' ': 'WAIT',
  '.': 'WAIT',
};

let initial = loadLevel(level001);
let current: GameState = initial;
const history: GameState[] = [current];

function draw(): void {
  console.clear();
  console.log(`Level: ${level001.name}  (par ${level001.parMoves})`);
  console.log('w/a/s/d move, space/. wait, z undo, r restart, q quit\n');
  console.log(renderAscii(current));
}

draw();

const rl = readline.createInterface({ input: process.stdin });
readline.emitKeypressEvents(process.stdin);
if (process.stdin.isTTY) process.stdin.setRawMode(true);

process.stdin.on('keypress', (str, key) => {
  if (key?.ctrl && key.name === 'c') process.exit(0);
  if (str === 'q') process.exit(0);

  if (str === 'r') {
    current = initial;
    history.length = 0;
    history.push(current);
    draw();
    return;
  }

  if (str === 'z') {
    if (history.length > 1) {
      history.pop();
      current = history[history.length - 1]!;
    }
    draw();
    return;
  }

  const action = str ? KEY_MAP[str] : undefined;
  if (!action) return;

  const next = step(current, action);
  if (next !== current) {
    current = next;
    history.push(current);
  }
  draw();
});

rl.on('close', () => process.exit(0));
