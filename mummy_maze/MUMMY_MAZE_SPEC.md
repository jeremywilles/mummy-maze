# Mummy Maze — Technical Specification

A browser recreation of the turn-based grid puzzle. The explorer escapes through the exit while
monsters that move faster but think worse chase them.

**Design principle:** the game is a deterministic state machine. All rules live in a pure,
framework-free core module with no rendering, no timers, and no randomness. The renderer is a
dumb function of state. This makes the whole thing testable and makes the level generator
possible (it needs to run the rules thousands of times per second).

---

## 1. Core loop

The game is strictly turn-based. Nothing happens between turns.

1. Player performs **one action**: move one orthogonal step, or *wait*.
2. Resolve player's action (movement, trap, key pickup, exit).
3. Each monster takes its allotted steps, **one step at a time, in order**.
4. After **every individual step**, check collisions.
5. Turn ends. Await next input.

The "one step at a time" detail matters enormously. A monster with two steps can catch you on its
first step; it does not teleport two squares. Many puzzle solutions depend on this.

---

## 2. Coordinate system and data model

### Grid

- Square grid, `N × N`. Classic size is **6 × 6**. Support 6–10.
- Cell `(x, y)`; `x` = column, left→right, `0..N-1`; `y` = row, top→bottom, `0..N-1`.
- Directions: `UP = (0,-1)`, `DOWN = (0,+1)`, `LEFT = (-1,0)`, `RIGHT = (+1,0)`.

### Walls — edge model, not cell model

Walls sit **between** cells, not inside them. Store them as two arrays so each wall exists exactly
once and can never be inconsistent:

```ts
// vWalls[y][x] === true  →  wall on the LEFT edge of cell (x, y)
// x ranges 0..N  (N+1 columns of vertical edges)
vWalls: boolean[N][N + 1]

// hWalls[y][x] === true  →  wall on the TOP edge of cell (x, y)
// y ranges 0..N  (N+1 rows of horizontal edges)
hWalls: boolean[N + 1][N]
```

All border edges are walls by default. The **exit** is a border edge with its wall removed and
flagged as the exit.

Single source of truth for movement:

```ts
function canStep(state, from: Cell, dir: Dir): boolean {
  const { x, y } = from;
  switch (dir) {
    case LEFT:  return !state.vWalls[y][x];
    case RIGHT: return !state.vWalls[y][x + 1];
    case UP:    return !state.hWalls[y][x];
    case DOWN:  return !state.hWalls[y + 1][x];
  }
}
```

Note this returns `true` for stepping through the exit gap — bounds are enforced by walls, not by
coordinate checks. Handle the resulting off-grid position as the win case.

### State

```ts
type Cell = { x: number; y: number };

type MonsterKind =
  | 'whiteMummy'    // 2 steps/turn, horizontal priority
  | 'redMummy'      // 2 steps/turn, vertical priority
  | 'whiteScorpion' // 1 step/turn,  horizontal priority
  | 'redScorpion';  // 1 step/turn,  vertical priority

type Monster = { id: string; kind: MonsterKind; pos: Cell; alive: boolean };

type GameState = {
  size: number;
  vWalls: boolean[][];
  hWalls: boolean[][];
  exit: { cell: Cell; dir: Dir };      // the border edge the player escapes through
  player: Cell;
  monsters: Monster[];
  traps: Cell[];
  key: Cell | null;                     // null once collected or if level has none
  gate: { cell: Cell; dir: Dir } | null;// an interior edge, walled until key is taken
  hasKey: boolean;
  status: 'playing' | 'won' | 'lost';
  lossReason?: 'caught' | 'trap';
  turn: number;
};
```

The gate is an *edge*, same as a wall. Picking up the key flips it from walled to open. Implement
by keeping the gate out of the wall arrays and adding an override in `canStep`, or by mutating
the arrays on pickup — the former is cleaner for undo.

### Purity contract

```ts
function step(state: GameState, action: Action): GameState  // returns a NEW state
```

No mutation of the input. This gives undo for free (push states onto a stack) and makes the
solver trivial to write.

---

## 3. Player movement

- Actions: `UP | DOWN | LEFT | RIGHT | WAIT`.
- A move is legal if `canStep()` passes. **Illegal moves consume no turn** — the monsters do not
  get a free move because you bumped a wall. This is important and easy to get wrong.
- `WAIT` is always legal and always consumes a turn. It's a real puzzle tool; do not omit it.
- Moving onto a monster's square is legal and kills you (see collisions).
- Moving onto the key square collects it and opens the gate, in the same turn.
- Moving onto a trap kills you immediately — monsters do not get to move.
- Moving through the exit edge wins immediately — monsters do not get to move.

---

## 4. Monster AI

This is the heart of the game. The monsters are **greedy and one-step blind**: they close the
distance on their priority axis if they can, otherwise the other axis, otherwise they stand still.
They do **not** pathfind. They will happily jam themselves against a wall forever. Every puzzle in
the game is built on exploiting this.

### Single step, horizontal-priority monster (white mummy / white scorpion)

```
function stepMonster(m, player):
  dx = sign(player.x - m.x)
  if dx != 0 and canStep(m.pos, dirOf(dx)):
      return m.pos + (dx, 0)

  dy = sign(player.y - m.y)
  if dy != 0 and canStep(m.pos, dirOf(dy)):
      return m.pos + (0, dy)

  return m.pos   // stuck; stays put
```

Vertical-priority monsters (red mummy / red scorpion) run the identical algorithm with the two
blocks swapped: `dy` first, then `dx`.

### Steps per turn

| Kind | Steps/turn | Priority axis |
| --- | --- | --- |
| White mummy | 2 | Horizontal |
| Red mummy | 2 | Vertical |
| White scorpion | 1 | Horizontal |
| Red scorpion | 1 | Vertical |

Each step is a full independent evaluation against the player's *current* position. Re-run the
algorithm; do not cache a direction.

### Ordering

Process monsters in a **fixed, stable order** (level definition order). Two-step monsters take
step 1, then step 2 — decide and document whether all monsters take step 1 before any takes step 2
(interleaved) or each monster completes both steps before the next moves (sequential).

> **Recommendation:** sequential — monster A finishes both steps, then monster B. Simpler to
> reason about and matches how mummy-vs-mummy collisions read on screen. Whichever you pick, lock
> it in and test it; it changes solutions on multi-monster levels.

### Traps and monsters

Monsters walk over traps unharmed. Traps threaten the player only.

### Monster collisions

If a monster's step lands it on a square occupied by another living monster, both die. This is a
core puzzle mechanic — luring two mummies together clears them.

```ts
monsterCollision: 'annihilate' | 'blockingRubble' | 'passThrough'
```

Make it a config flag. Default `'annihilate'` (both removed, square becomes normal floor). I'd
suggest verifying against footage of the original before locking it — my recollection of whether
the corpses leave an obstacle is not reliable enough to build on.

---

## 5. Collision resolution

Check after **every** individual step, player's and monster's alike:

| Condition | Result |
| --- | --- |
| Player moves onto a monster | `lost` / `caught` |
| Monster steps onto the player | `lost` / `caught` |
| Player steps onto a trap | `lost` / `trap` |
| Monster steps onto a monster | both `alive = false` (per config) |
| Player exits through the exit edge | `won` |

Once `status !== 'playing'`, `step()` is a no-op. Remaining monster steps are abandoned.

---

## 6. Level format

```jsonc
{
  "id": "level-001",
  "name": "First Steps",
  "size": 6,
  "walls": {
    // sparse edge lists — far more readable to author than dense arrays
    "vertical":   [[1, 2], [3, 0]],   // [x, y] → wall on left edge of (x, y)
    "horizontal": [[0, 3], [4, 5]]    // [x, y] → wall on top edge of (x, y)
  },
  "exit":    { "cell": [5, 2], "dir": "RIGHT" },
  "player":  [0, 5],
  "monsters": [
    { "kind": "whiteMummy", "pos": [4, 1] }
  ],
  "traps": [[2, 2]],
  "key":  [1, 0],
  "gate": { "cell": [3, 3], "dir": "UP" },
  "parMoves": 14
}
```

Validate on load and fail loudly: entities in bounds, no two entities on the same square, exit on
a border edge, gate on an interior edge, key present iff gate present, and — via the solver —
the level is actually solvable.

---

## 7. Level generation

Generation is search plus verification. Never ship a generated level the solver hasn't cleared.

### Solver

State-space BFS over `(player, sortedMonsterPositions, hasKey)`. The branching factor is 5 and
monsters are deterministic, so this is fast.

```
solve(level) -> { solvable: bool, minMoves: int, solution: Action[] }

  queue = [initialState]
  seen  = { encode(initialState) }
  while queue not empty:
      s = queue.pop_front()
      for action in [UP, DOWN, LEFT, RIGHT, WAIT]:
          next = step(s, action)
          if next.status == 'won':  return path + [action]
          if next.status == 'lost': continue
          if encode(next) in seen:  continue     // includes turn-count-free encoding
          seen.add(encode(next)); queue.push_back(next)
  return unsolvable
```

The encoding must **exclude** `turn`, or every state looks novel and the search explodes. Include
dead monsters' status.

### Generator loop

1. Seeded RNG (`mulberry32` or similar) so any level is reproducible from its seed.
2. Random maze layout: carve a spanning tree, then knock out extra walls to a target density
   (~15–25% of interior edges remaining as walls plays well — full mazes are too claustrophobic
   for the chase mechanic).
3. Place exit on a random border edge; place player far from it; place monsters.
4. Run the solver.
5. Reject if unsolvable, if `minMoves` falls outside the difficulty band, or if the solution
   contains no `WAIT` and no direction reversal (those levels are boring — the interesting ones
   require you to bait the mummy).
6. Emit level + seed + `minMoves` as par.

Difficulty bands: tune empirically, but roughly — easy `minMoves` 6–12 with one monster; medium
12–20 with a trap or two monsters; hard 20+ with keys, gates, and mixed monster types.

---

## 8. Rendering and animation

- Canvas or SVG both fine at this scale. Canvas is simpler for tile-based; SVG is easier for
  crisp scaling and accessibility hooks. Either way, **render is a pure function of state.**
- Animation is cosmetic only. The logical state jumps instantly; the renderer interpolates.
  Never let animation timing feed back into rules.
- Queue the turn's discrete events (`playerMoved`, `monsterMoved`, `monstersCollided`,
  `keyTaken`, `caught`) and play them back sequentially, ~120–180ms per step. Two-step monsters
  visibly take two hops — this is how the player learns the AI.
- Input is locked during playback, but **buffer one keypress** so fast play feels responsive.
- Offer a "fast" toggle that drops animation to ~60ms. Experienced players will want it.

---

## 9. Input

| Input | Action |
| --- | --- |
| Arrows / WASD | Move |
| Space / `.` | Wait |
| `Z` / Ctrl+Z | Undo one turn |
| `R` | Restart level |
| Swipe / tap-adjacent-cell | Move (touch) |
| Tap player | Wait (touch) |

Undo pops the state stack. Unlimited undo — this is a puzzle game, not a test of patience.
Track "solved without undo" separately if you want a completion flourish.

---

## 10. Testing

The core is pure, so test it hard.

**Table-driven AI tests.** Small fixtures, one assertion each:
- White mummy on the same row moves horizontally toward the player.
- White mummy with a wall on its horizontal path falls through to vertical.
- Mummy boxed in on both axes stays put.
- Red mummy in the identical fixture moves vertically instead.
- Two-step mummy catches a player who is two squares away.
- Mummy catches the player on its **first** of two steps and the second never runs.

**Rules tests:**
- Bumping a wall does not advance the turn or move monsters.
- `WAIT` does advance the turn.
- Player stepping onto a mummy dies.
- Trap kills player, monster crosses trap unharmed.
- Two mummies converging on one square both die.
- Gate is impassable before key, passable after.

**Property tests:**
- `step()` never mutates its input (deep-freeze the input in tests).
- Every generated level is solvable by the solver.
- Replaying a solver's solution from the initial state always reaches `won`.

**Regression fixtures:** when a level plays wrong, snapshot it as a test case.

---

## 11. Build order

1. State types, wall model, `canStep`, `step()` for player only. Console-render with ASCII.
2. Monster AI + collisions. Full ASCII-playable game. **Get this fully tested before any UI.**
3. Solver + a handful of hand-authored levels.
4. Canvas/SVG renderer, animation queue, input.
5. Traps, keys, gates, scorpions.
6. Level generator.
7. Progression, persistence, polish, audio.

Steps 1–2 are the whole game. Everything after is presentation.

---

## 12. Open questions to settle before coding

- Monster-vs-monster collision aftermath — obstacle or clear floor?
- Interleaved or sequential multi-step ordering (recommendation above: sequential).
- Do scorpions and mummies annihilate each other, or only same-type?
- Does the original allow moving onto a trap knowingly, or block it as an illegal move? Killing
  the player is the more faithful and more interesting choice.
- Is there a move limit or timer? Recommend no — it fights the puzzle design.
