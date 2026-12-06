# Undervisited Radar — next Roblox breakout

[![bounty](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)
[![rank](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/Niuyyuy/undervisited-radar-2026/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)
[![reward](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/Niuyyuy/undervisited-radar-2026/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)

A small offline forecaster for the make.fun bounty
[Undervisited Radar — rank the next Roblox breakout](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)
($500, 15 paid places). Given one snapshot of Roblox games, it names the
small games (under 25,000 visits) most likely to cross 100,000 visits in the
30 days that follow.

## What it does

`main.ts` reads a single snapshot from `/input/<id>.in` and writes its answer
to `/output/<id>.out` as `{"ranked": ["g123", ...]}` — at most ten ids,
likeliest first, or an empty list when nothing looks like a breakout. It takes
no arguments, needs no network, and finishes each case far inside the
two-second cap. The output is fully deterministic: run it twice and the bytes
are identical.

## How it picks

Every eligible game gets a projected 30-day visit total, built from its own
14-day history:

- **Sustained growth first.** A log-linear trend over the days the game
  actually had visits, damped (growth never compounds at full speed for a
  whole month), projected forward from a recent level that is pulled up to
  today along the trend.
- **Spikes are stripped out.** A day with several times the game's usual
  visits is replaced by its typical level before any trend is measured, so a
  one-day flash that fades within days cannot masquerade as growth.
- **Recent momentum counts.** A game whose last three days sit above the
  three before them scores higher than one already levelling off.
- **Fresh launches are handled apart.** A game with only a couple of days of
  history has no trend to measure, so it is judged on its launch size alone
  and only joins the list in a strong week, when there is room past the
  steady growers.
- **Quiet weeks stay empty.** The drift of the whole platform (all games'
  daily visits together) tells whether the week can carry a breakout at all;
  when it is flat or falling, the answer is `[]`, because any pick scores
  zero on a week where nothing breaks out.

The list is cut where the projected total stops covering the gap to 100,000
visits, so quiet weeks name few games and viral weeks name up to ten.

## Running it locally

Node.js 22 or later: put a snapshot in a directory and point the program at
it —

```sh
MAKEFUN_INPUT_DIR=/path/to/input MAKEFUN_OUTPUT_DIR=/path/to/output node main.ts
```

Without those variables it uses `/input` and `/output`, as the grader does.
Standard input is ignored and nothing is printed to standard output.

## Checked against the public examples

Scored with the kit's own checker on all 13 public examples: ex1 scores 1.0,
the twelve practice snapshots score 0.30–1.0 (twelve of thirteen pass their
0.4 bar; the one miss is a quiet week at 0.30). Every case runs in about
0.2 seconds and produces byte-identical output on a repeat run.
