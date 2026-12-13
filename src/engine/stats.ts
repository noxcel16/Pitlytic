/**
 * Small, dependency-free statistics helpers. Every function returns null (not 0 or NaN)
 * when the answer is undefined, so callers cannot accidentally show a made-up number.
 */

export const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

export function mean(xs: number[]): number | null {
  return xs.length === 0 ? null : sum(xs) / xs.length;
}

export function quantile(xs: number[], q: number): number | null {
  if (xs.length === 0 || q < 0 || q > 1) return null;
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q; // linear interpolation (R type 7)
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

export const median = (xs: number[]): number | null => quantile(xs, 0.5);

export function iqr(xs: number[]): { q1: number; q3: number; iqr: number } | null {
  const q1 = quantile(xs, 0.25);
  const q3 = quantile(xs, 0.75);
  if (q1 === null || q3 === null) return null;
  return { q1, q3, iqr: q3 - q1 };
}

/** Sample standard deviation (n - 1). Needs at least 2 values. */
export function stdev(xs: number[]): number | null {
  if (xs.length < 2) return null;
  const m = sum(xs) / xs.length;
  return Math.sqrt(sum(xs.map(x => (x - m) ** 2)) / (xs.length - 1));
}

/** Median absolute deviation (unscaled). */
export function mad(xs: number[]): number | null {
  const m = median(xs);
  if (m === null) return null;
  return median(xs.map(x => Math.abs(x - m)));
}

/** Modified z-score (Iglewicz & Hoaglin). Undefined when MAD is 0. */
export function robustZ(x: number, med: number, madValue: number): number | null {
  if (!(madValue > 0)) return null;
  return (0.6745 * (x - med)) / madValue;
}

/** Ranks with ties averaged (1-based). */
export function rankAverage(xs: number[]): number[] {
  const idx = xs.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(xs.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1].v === idx[i].v) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[idx[k].i] = r;
    i = j + 1;
  }
  return ranks;
}

export interface Correlation {
  r: number;
  n: number;
  /** 95% confidence interval; only provided when n >= 10 (see ciLevel note below). */
  ci: [number, number] | null;
}

/** Keeps only the pairs where both values are finite numbers. Missing values are dropped, never zeroed. */
export function completePairs(xs: (number | null | undefined)[], ys: (number | null | undefined)[]): [number[], number[]] {
  const a: number[] = [];
  const b: number[] = [];
  const n = Math.min(xs.length, ys.length);
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    if (typeof x === "number" && Number.isFinite(x) && typeof y === "number" && Number.isFinite(y)) {
      a.push(x);
      b.push(y);
    }
  }
  return [a, b];
}

function pearsonRaw(x: number[], y: number[]): number | null {
  const n = x.length;
  if (n < 3) return null;
  const mx = sum(x) / n;
  const my = sum(y) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return null; // a constant variable has no defined correlation
  return Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
}

export const MIN_N_FOR_CI = 10;

/** Fisher-z interval for Pearson r. */
function pearsonCi(r: number, n: number): [number, number] | null {
  if (n < MIN_N_FOR_CI || Math.abs(r) >= 1) return null;
  const z = Math.atanh(r);
  const se = 1 / Math.sqrt(n - 3);
  return [Math.tanh(z - 1.96 * se), Math.tanh(z + 1.96 * se)];
}

/** Bonett-Wright interval for Spearman rho. */
function spearmanCi(rho: number, n: number): [number, number] | null {
  if (n < MIN_N_FOR_CI || Math.abs(rho) >= 1) return null;
  const z = Math.atanh(rho);
  const se = Math.sqrt((1 + (rho * rho) / 2) / (n - 3));
  return [Math.tanh(z - 1.96 * se), Math.tanh(z + 1.96 * se)];
}

export function pearson(xs: (number | null | undefined)[], ys: (number | null | undefined)[]): Correlation | null {
  const [x, y] = completePairs(xs, ys);
  const r = pearsonRaw(x, y);
  return r === null ? null : { r, n: x.length, ci: pearsonCi(r, x.length) };
}

export function spearman(xs: (number | null | undefined)[], ys: (number | null | undefined)[]): Correlation | null {
  const [x, y] = completePairs(xs, ys);
  if (x.length < 3) return null;
  const r = pearsonRaw(rankAverage(x), rankAverage(y));
  return r === null ? null : { r, n: x.length, ci: spearmanCi(r, x.length) };
}

export type Strength = "negligible" | "weak" | "moderate" | "strong";

/** Conventional (Cohen-style) bands. These are labels for communication, not tests. */
export function correlationStrength(r: number): Strength {
  const a = Math.abs(r);
  if (a < 0.1) return "negligible";
  if (a < 0.3) return "weak";
  if (a < 0.5) return "moderate";
  return "strong";
}

export type Reliability = "insufficient" | "tentative" | "moderate" | "good";

/** How much weight a sample of size n can carry. Conventions, documented in docs/METRICS.md. */
export function reliabilityForN(n: number): Reliability {
  if (n < 10) return "insufficient";
  if (n < 30) return "tentative";
  if (n < 100) return "moderate";
  return "good";
}

/** Cliff's delta: P(b > a) - P(b < a). Non-parametric effect size in [-1, 1]. */
export function cliffsDelta(a: number[], b: number[]): number | null {
  if (a.length === 0 || b.length === 0) return null;
  let gt = 0;
  let lt = 0;
  for (const x of a) {
    for (const y of b) {
      if (y > x) gt++;
      else if (y < x) lt++;
    }
  }
  return (gt - lt) / (a.length * b.length);
}

export function cliffsLabel(d: number): "negligible" | "small" | "medium" | "large" {
  const a = Math.abs(d);
  if (a < 0.147) return "negligible";
  if (a < 0.33) return "small";
  if (a < 0.474) return "medium";
  return "large";
}

/** Shannon entropy normalised to [0, 1] over k categories. Null when k < 2 or total is 0. */
export function normalisedEntropy(amounts: number[], k: number): number | null {
  const total = sum(amounts);
  if (k < 2 || !(total > 0)) return null;
  let h = 0;
  for (const a of amounts) {
    if (a > 0) {
      const p = a / total;
      h -= p * Math.log(p);
    }
  }
  return Math.max(0, Math.min(1, h / Math.log(k)));
}

/** Total variation distance between two share distributions keyed by label. Range [0, 1]. */
export function totalVariation(p: Record<string, number>, q: Record<string, number>): number {
  const keys = new Set([...Object.keys(p), ...Object.keys(q)]);
  let d = 0;
  for (const k of keys) d += Math.abs((p[k] ?? 0) - (q[k] ?? 0));
  return d / 2;
}

export function groupBy<T>(items: T[], key: (t: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const it of items) {
    const k = key(it);
    (out[k] ||= []).push(it);
  }
  return out;
}

/** Percentage change from a to b. Null when a is 0 or either side is missing. */
export function percentChange(a: number | null, b: number | null): number | null {
  if (a === null || b === null || a === 0) return null;
  return ((b - a) / Math.abs(a)) * 100;
}

/** Percentile rank of x within xs (share of values strictly below, ties half-counted), 0-100. */
export function percentileRank(xs: number[], x: number): number | null {
  if (xs.length === 0) return null;
  let below = 0;
  let equal = 0;
  for (const v of xs) {
    if (v < x) below++;
    else if (v === x) equal++;
  }
  return ((below + equal / 2) / xs.length) * 100;
}
