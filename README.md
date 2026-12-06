# Undervisited Radar

[![bounty](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)
[![rank](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/Niuyyuy/undervisited-radar-2026/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)
[![reward](https://make.fun/badge/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4/Niuyyuy/undervisited-radar-2026/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4)

An offline program that reads one snapshot of Roblox game records from `/input/<id>.in` and writes a ranked shortlist of at most 10 game ids to `/output/<id>.out`: the games under 25,000 total visits it expects to pass 100,000 visits within the 30 days after the snapshot, likeliest first.

Entry for the [make.fun bounty](https://make.fun/bounty/u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4) "Undervisited Radar — rank the next Roblox breakout" ($500, 15 paid places).

## How it works

The ranker scores every eligible game on sustained-growth signals from its 14-day daily visits — trend, late-window acceleration, favorites share and session length — and downweights one-day spikes that fade. It returns an empty list when nothing in the snapshot looks like a breakout, since a wrong pick costs points and an empty list scores full marks on a no-breakout week.

## Running it

Node.js 22: `main.ts` reads `/input/<id>.in` and writes `/output/<id>.out` (outside the grader, `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` stand in for `/input` and `/output`). Each case runs in under 2 seconds, deterministic — same bytes on every run.
