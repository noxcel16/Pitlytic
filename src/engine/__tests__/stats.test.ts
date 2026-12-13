import { describe, it, expect } from "vitest";
import * as S from "../stats";

describe("descriptive statistics", () => {
  it("returns null, never 0, for empty input", () => {
    expect(S.mean([])).toBeNull();
    expect(S.median([])).toBeNull();
    expect(S.stdev([5])).toBeNull();
    expect(S.mad([])).toBeNull();
  });
  it("computes median of odd and even counts", () => {
    expect(S.median([3, 1, 2])).toBe(2);
    expect(S.median([1, 2, 3, 4])).toBe(2.5);
  });
  it("uses sample standard deviation", () => {
    expect(S.stdev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3);
  });
  it("median absolute deviation is robust to one outlier", () => {
    expect(S.mad([10, 10, 10, 10, 1000])).toBe(0);
  });
  it("robust z is undefined when MAD is zero", () => {
    expect(S.robustZ(5, 10, 0)).toBeNull();
  });
});

describe("correlation", () => {
  it("pearson of perfect line is 1", () => {
    expect(S.pearson([1, 2, 3, 4], [2, 4, 6, 8])?.r).toBeCloseTo(1, 10);
  });
  it("spearman is 1 for any monotone relationship", () => {
    expect(S.spearman([1, 2, 3, 4, 5], [1, 4, 9, 16, 25])?.r).toBeCloseTo(1, 10);
  });
  it("drops pairs with missing values instead of zeroing them", () => {
    const r = S.pearson([1, null, 3, 4, 5], [2, 100, 6, 8, 10]);
    expect(r?.n).toBe(4);
  });
  it("returns null for constant variables", () => {
    expect(S.pearson([1, 1, 1, 1], [1, 2, 3, 4])).toBeNull();
  });
  it("returns null below 3 pairs", () => {
    expect(S.pearson([1, 2], [1, 2])).toBeNull();
  });
  it("confidence interval requires n >= 10", () => {
    expect(S.pearson([1, 2, 3, 4, 5], [2, 1, 4, 3, 5])?.ci).toBeNull();
    const big = Array.from({ length: 20 }, (_, i) => i);
    const ci = S.pearson(big, big.map(v => v + (v % 3)))?.ci;
    expect(ci).not.toBeNull();
    expect(ci![0]).toBeLessThan(ci![1]);
  });
  it("spearman ties are averaged", () => {
    expect(S.rankAverage([10, 20, 20, 30])).toEqual([1, 2.5, 2.5, 4]);
  });
});

describe("effect sizes and reliability", () => {
  it("cliffs delta is -1, 0 or 1 at the extremes", () => {
    expect(S.cliffsDelta([1, 2], [3, 4])).toBe(1);
    expect(S.cliffsDelta([3, 4], [1, 2])).toBe(-1);
    expect(S.cliffsDelta([1, 2], [1, 2])).toBe(0);
  });
  it("cliffs delta is null with an empty group", () => {
    expect(S.cliffsDelta([], [1])).toBeNull();
  });
  it("reliability bands", () => {
    expect(S.reliabilityForN(9)).toBe("insufficient");
    expect(S.reliabilityForN(10)).toBe("tentative");
    expect(S.reliabilityForN(100)).toBe("good");
  });
  it("normalised entropy: one subject is 0, even split is 1", () => {
    expect(S.normalisedEntropy([60], 1)).toBeNull();
    expect(S.normalisedEntropy([60, 0], 2)).toBe(0);
    expect(S.normalisedEntropy([30, 30], 2)).toBeCloseTo(1, 10);
  });
  it("percentage change returns null when the baseline is zero", () => {
    expect(S.percentChange(0, 5)).toBeNull();
    expect(S.percentChange(10, 15)).toBe(50);
    expect(S.percentChange(null, 15)).toBeNull();
  });
});
