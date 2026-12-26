# Decisions

`USER` is intent and binding. `AGENT` is an assistant's proposal, in use but open to change.
`MUMMY_MAZE_SPEC.md` is the original design and is not edited here; see Deviations.

| ID | By | Decision |
| --- | --- | --- |
| D1 | USER | Two mummies that meet both explode. Only the two involved are destroyed. |
| D2 | USER | The "opposite" mummy is the red one: vertical first, where white is horizontal first. |
| D3 | USER | Difficulty rises as you move up the levels. |
| D4 | USER | Look: classic tomb cartoon. Warm sandstone, torchlight, chunky mummies, pith-helmet explorer, original art. |
| D5 | USER | Many more levels, with some built on pairs of mummies and some on the red mummy. |
| D6 | AGENT | D1 applies to any two monsters, scorpions included (as already chosen for the first version). |
| D7 | AGENT | 60 levels in tiers of 15, 13, 11, 9, 7 and 5, so the level map is a stepped pyramid. |
| D8 | AGENT | Rating is moves + 2 x baits + fatal choices / 2, and must strictly increase across all 60. |
| D9 | AGENT | Three uncleared levels are open at a time. "Open every chamber" removes the lock. |
| D10 | AGENT | Levels are built ahead of time and checked in, so the page never waits on the generator. |
| D11 | AGENT | Red monsters differ by shape as well as colour: a striped headcloth, or banded shell. |
| D12 | AGENT | A scorch mark shows where monsters exploded. It is visual only; the floor is clear. |

## Deviations

- Spec 7 picks levels by move count in three bands. D8 replaces the bands with one rising scale.
- Spec 6 has a `name` in the level format. Names now belong to the campaign, not to the rules.
- The three original hand-made levels are now solver test fixtures and are not in the campaign.
- Saved results from the first version are ignored (the levels changed) but not erased.

## Graphics rubric

Scored 0-10 from the play camera, without being told which version is new. Ship at 8 or more.

1. Player, monsters, traps, key and exit are each recognisable at a glance
2. Walls and openings are unambiguous
3. White and red monsters are distinguishable without colour
4. One consistent style, matching D4
5. Layout: the board dominates and controls are easy to find
6. The screen shows only what this turn needs
7. Text is legible and plainly worded

### Scores

Blind review of one gameplay screenshot of each version. Rounds 1 to 4 used a new reviewer each
time. From round 2 the brief also said that players must predict each monster's move.

| Item | Old (4 rounds) | Round 1 | Round 2 | Round 3 | Round 4, shipped |
| --- | --- | --- | --- | --- | --- |
| 1 Pieces | 2-3 | 7 | 7 | 8 | **7** |
| 2 Walls | 6 | 7 | 7 | 7 | **7** |
| 3 Red vs white | n/a | 8 | 8 | 8 | 8 |
| 4 Style | 1 | 8 | 8 | 8 | 8 |
| 5 Layout | 5-6 | 8 | 7 | 8 | 8 |
| 6 Only what is needed | 5-7 | 6 | 7 | 7 | **7** |
| 7 Text | 5-6 | 7 | 7 | 7 | 8 |

Items 1, 2 and 6 are below the bar of 8 and need the user's call:

- **1:** an exit on the left or right is drawn as stairs turned sideways and can read as a stack of slabs.
- **2:** horizontal walls look heavier than vertical ones.
- **6:** the monster rules are always on screen. AGENT view: keep them, since each move depends on them.

Play testing by a person is pending.
