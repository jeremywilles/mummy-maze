# Mummy Maze

A turn-based escape puzzle for the browser. You take one step, the mummies take two, and they are
faster than they are clever. 60 chambers across six tiers, each harder than the last.

```
npm install
npm run dev            # play at the address it prints
npm test
npm run typecheck
npm run build:levels   # regenerate the campaign (about 20 seconds)
npm run play -- twins-01   # play one level in the terminal
```

## Rules

- Move one square or wait. Bumping a wall costs nothing.
- **White** monsters close the gap sideways first. **Red** ones do the opposite: up and down first.
- Mummies take two steps a turn, scorpions one. None of them plan around walls.
- Two monsters that meet blow each other up. Any others keep hunting.
- Spikes kill you but not monsters. A gate stops everyone until you hold the golden ankh.

## Layout

| Path | What it holds |
| --- | --- |
| `src/core` | Pure rules, solver and difficulty rating. No DOM, timers or randomness. |
| `src/game` | One attempt (undo, restart) and saved progress, still free of the DOM. |
| `src/generator` | Seeded maze building and the search that steers a level to a target difficulty. |
| `src/campaign` | `chapters.ts` is the source; `levels.generated.ts` is built from it. |
| `src/web` | Screens, input, sound. `board/` draws and animates and never decides rules. |

## Difficulty

A level's rating is `moves + 2 x baits + fatal choices / 2`, measured along its shortest solution.
A *bait* is a move that gains no ground: waiting, or walking away to lure a monster. A *fatal
choice* is a legal move that loses or makes the level unwinnable. Tests fail if any level is not
rated harder than the one before it.

To change the campaign, edit `src/campaign/chapters.ts`, run `npm run build:levels`, then `npm test`.
