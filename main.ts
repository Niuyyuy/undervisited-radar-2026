// Undervisited Radar: rank the next Roblox breakout.
//
// Reads one snapshot from /input/<id>.in (or $MAKEFUN_INPUT_DIR) and writes
// {"ranked": [...]} to /output/<id>.out (or $MAKEFUN_OUTPUT_DIR). The answer
// holds at most ten ids of games under 25,000 visits, likeliest first, or an
// empty list when the week looks like it carries no breakout at all.
//
// How a game is judged: its 14 daily visit counts are cleaned of one-day
// spikes, a log-linear growth trend is fitted over the days it actually had
// visits, and the recent level is projected 30 days ahead at a damped rate.
// The projection is divided by the visits still needed to reach 100,000, so
// a game only ranks when its own history says it can close that gap. A
// platform-wide drift check decides whether any breakout is plausible this
// week; fresh launches (too little history for a trend) are ranked on launch
// size and only fill spare slots in a strong week.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

type Game = {
  id: string;
  visits: number;
  favorites: number;
  avg_session_min: number;
  daily_visits: number[];
};

type Scored = {
  id: string;
  score: number;
  launch: boolean;
  level: number;
};

const MAX_PICKS = 10;
const ELIGIBLE_VISITS = 25000;
const BREAKOUT_VISITS = 100000;
const FORECAST_DAYS = 30;
// A game's trend never compounds at full speed for a month: scale it down
// and cap it, so a steep two-week ramp cannot project absurd totals.
const GROWTH_DAMP = 0.6;
const GROWTH_CAP = 0.12;
const GROWTH_FLOOR = -0.1;
// A game is only picked when its projected 30 days cover the whole gap.
const COVER_MIN = 1.0;
// Platform drift below this means the week cannot carry a breakout.
const PLATFORM_MIN = 0.008;
// Launches only join once this many steady growers already made the list.
const LAUNCH_AFTER = 7;
const LAUNCH_MIN_LEVEL = 150;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  if (n === 0) return 0;
  return n % 2 === 1
    ? sorted[(n - 1) / 2]
    : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
}

function logSlope(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += Math.log(values[i] + 1);
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = i - meanX;
    num += dx * (Math.log(values[i] + 1) - meanY);
    den += dx * dx;
  }
  return den === 0 ? 0 : num / den;
}

// One-day flashes (a day several times the game's usual visits) fade within
// days, so they are replaced by the game's typical level before any trend
// is measured. At most three days are replaced; genuine growth survives
// because no single day of a steady climb stands out that far.
function despike(daily: number[]): number[] {
  const out = [...daily];
  for (let round = 0; round < 3; round++) {
    const nonzero = out.filter((v) => v > 0);
    if (nonzero.length < 4) break;
    const typical = median(nonzero);
    const peak = Math.max(...out);
    if (peak <= 3 * Math.max(typical, 1)) break;
    out[out.indexOf(peak)] = typical;
  }
  return out;
}

// The platform's own drift: the log-slope of every game's daily visits
// added together. Viral weeks drift up, flat weeks sit near zero, and a
// week where nothing breaks out drifts down or stalls.
function platformDrift(games: Game[]): number {
  const width = Math.min(...games.map((g) => g.daily_visits.length));
  if (width < 2 || games.length === 0) return 0;
  const totals: number[] = [];
  for (let i = 0; i < width; i++) {
    let sum = 0;
    for (const g of games) sum += g.daily_visits[i] ?? 0;
    totals.push(sum);
  }
  return logSlope(totals);
}

// Sum of r + r^2 + ... + r^days, the closed form of a geometric series.
function geometricSum(rate: number, days: number): number {
  if (Math.abs(rate - 1) < 1e-12) return days;
  const r = rate;
  return (r * (1 - Math.pow(r, days))) / (1 - r);
}

function scoreGame(g: Game): Scored {
  const cleaned = despike(g.daily_visits);
  const active = cleaned.filter((v) => v > 0);
  const gap = BREAKOUT_VISITS - g.visits;

  // Too little history for a trend: judge on launch size alone.
  if (active.length <= 3) {
    return { id: g.id, score: 0, launch: true, level: cleaned[cleaned.length - 1] ?? 0 };
  }

  const trend = logSlope(active);
  const window = Math.min(7, active.length);
  let level = median(active.slice(-window));
  // The median lags a rising game, so pull it up to today along the trend.
  if (trend > 0) level *= Math.exp(trend * (window - 1) / 2);

  const effective = Math.min(
    Math.max(trend * GROWTH_DAMP, GROWTH_FLOOR),
    GROWTH_CAP,
  );
  const projected =
    Math.abs(effective) < 1e-9
      ? level * FORECAST_DAYS
      : level * geometricSum(Math.exp(effective), FORECAST_DAYS);

  let score = projected / Math.max(1, gap);

  // Recent momentum: the last three days against the three before them.
  if (active.length >= 6) {
    const recent = median(active.slice(-3));
    const before = median(active.slice(-6, -3));
    const ratio = recent / Math.max(1, before);
    score *= 0.5 + 0.5 * Math.min(Math.max(ratio, 0), 2);
  }
  return { id: g.id, score, launch: false, level };
}

function rank(snapshot: { games: Game[] }): string[] {
  const games = snapshot.games ?? [];
  const eligible = games.filter(
    (g) =>
      typeof g.id === "string" &&
      typeof g.visits === "number" &&
      g.visits < ELIGIBLE_VISITS &&
      Array.isArray(g.daily_visits),
  );
  if (eligible.length === 0) return [];

  // A flat or falling platform carries no breakout: answer empty.
  if (platformDrift(games) < PLATFORM_MIN) return [];

  const scored = eligible.map(scoreGame);
  const steady = scored
    .filter((s) => !s.launch)
    .sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  const launches = scored
    .filter((s) => s.launch)
    .sort((a, b) => b.level - a.level || (a.id < b.id ? -1 : 1));

  const picked = steady
    .filter((s) => s.score >= COVER_MIN)
    .slice(0, MAX_PICKS)
    .map((s) => s.id);

  // In a strong week there is room past the steady growers: fill the spare
  // slots with the biggest fresh launches.
  if (picked.length >= LAUNCH_AFTER) {
    for (const launch of launches) {
      if (picked.length >= MAX_PICKS) break;
      if (launch.level >= LAUNCH_MIN_LEVEL) picked.push(launch.id);
    }
  }
  return picked;
}

function main(): void {
  const inputDir = process.env.MAKEFUN_INPUT_DIR ?? "/input";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  let inputPath = "";
  let caseId = "";
  const argvInput = process.argv[2];
  const argvOutput = process.argv[3];
  if (argvInput) {
    // A single .in file, or a directory holding one (same as $MAKEFUN_INPUT_DIR).
    if (argvInput.endsWith(".in")) {
      inputPath = argvInput;
      caseId = basename(argvInput).replace(/\.in$/, "");
    } else {
      const files = readdirSync(argvInput)
        .filter((f) => f.endsWith(".in"))
        .sort();
      if (files.length === 0) throw new Error("no .in file in input dir");
      caseId = files[0].replace(/\.in$/, "");
      inputPath = join(argvInput, files[0]);
    }
  } else {
    const files = readdirSync(inputDir)
      .filter((f) => f.endsWith(".in"))
      .sort();
    if (files.length === 0) throw new Error("no .in file in input dir");
    caseId = files[0].replace(/\.in$/, "");
    inputPath = join(inputDir, files[0]);
  }
  const outPath = argvOutput ?? join(outputDir, `${caseId}.out`);

  let ranked: string[] = [];
  try {
    const snapshot = JSON.parse(readFileSync(inputPath, "utf8"));
    ranked = rank(snapshot);
  } catch {
    ranked = [];
  }
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(outPath, `${JSON.stringify({ ranked })}\n`, "utf8");
}

main();
