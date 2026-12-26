/** Terminal version, for trying rules without the browser. Usage: npm run play -- [level id] */
import readline from 'node:readline';
import { LEVELS } from '../campaign/levels.generated.js';
import { renderAscii } from '../core/ascii.js';
import type { Action } from '../core/types.js';
import { GameSession } from '../game/session.js';

const KEYS: Record<string, Action> = {
  w: 'UP',
  a: 'LEFT',
  s: 'DOWN',
  d: 'RIGHT',
  ' ': 'WAIT',
  '.': 'WAIT',
};

const wanted = process.argv[2] ?? LEVELS[0]!.id;
const level = LEVELS.find((l) => l.id === wanted);
if (!level) {
  console.error(`No level "${wanted}". Levels: ${LEVELS.map((l) => l.id).join(', ')}`);
  process.exit(1);
}
const session = new GameSession(level);

function draw(): void {
  console.clear();
  console.log(`${level!.name} (${level!.id}, par ${level!.parMoves})`);
  console.log('w/a/s/d move, space waits, z undoes, r restarts, q quits');
  console.log('@ you, M white mummy, m red mummy, S/s scorpions, ^ trap, K key, # gate, E exit\n');
  console.log(renderAscii(session.state));
}

readline.emitKeypressEvents(process.stdin);
if (process.stdin.isTTY) process.stdin.setRawMode(true);
process.stdin.on('keypress', (char: string | undefined, key?: { ctrl?: boolean; name?: string }) => {
  if (char === 'q' || (key?.ctrl && key.name === 'c')) process.exit(0);
  if (char === 'r') session.restart();
  else if (char === 'z') session.undo();
  else if (char && KEYS[char]) session.act(KEYS[char]);
  draw();
});

draw();
