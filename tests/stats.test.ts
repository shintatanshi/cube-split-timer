import { describe, expect, it } from "vitest";
import {
  calculateCfopPhaseStats,
  calculatePracticeStats,
  calculateStats,
  getTrimCount,
  getActiveSolves,
} from "../src/lib/stats";
import type {
  CfopSplitSolveRecord,
  CrossPracticeSolveRecord,
  F2lPairSplitSolveRecord,
  F2lPracticeSolveRecord,
  NormalSolveRecord,
  Penalty,
  SolveRecord,
} from "../src/types";

function makeNormalSolve(
  id: string,
  totalTime: number,
  options: { penalty?: Penalty; deletedAt?: string | null } = {},
): NormalSolveRecord {
  return {
    id,
    mode: "normal",
    totalTime,
    scramble: "R U R' U'",
    penalty: options.penalty ?? "none",
    deletedAt: options.deletedAt ?? null,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function makeCfopSolve(
  id: string,
  phases: { cross: number; f2l: number; oll: number; pll: number },
  options: { penalty?: Penalty; deletedAt?: string | null } = {},
): CfopSplitSolveRecord {
  return {
    id,
    mode: "cfop_split",
    totalTime: phases.cross + phases.f2l + phases.oll + phases.pll,
    crossTime: phases.cross,
    f2lTime: phases.f2l,
    ollTime: phases.oll,
    pllTime: phases.pll,
    scramble: "R U R' U'",
    penalty: options.penalty ?? "none",
    deletedAt: options.deletedAt ?? null,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function makeCrossPracticeSolve(
  id: string,
  crossTime: number,
  options: { penalty?: Penalty; deletedAt?: string | null } = {},
): CrossPracticeSolveRecord {
  return {
    id,
    mode: "cross_practice",
    totalTime: crossTime,
    crossTime,
    crossColor: "white",
    scramble: "R U R' U'",
    penalty: options.penalty ?? "none",
    deletedAt: options.deletedAt ?? null,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function makeF2lPracticeSolve(
  id: string,
  f2lTime: number,
  options: { penalty?: Penalty; deletedAt?: string | null } = {},
): F2lPracticeSolveRecord {
  return {
    id,
    mode: "f2l_practice",
    totalTime: f2lTime,
    f2lTime,
    scramble: "R U R' U'",
    penalty: options.penalty ?? "none",
    deletedAt: options.deletedAt ?? null,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function makeF2lPairSolve(
  id: string,
  pairs: { pair1: number; pair2: number; pair3: number; pair4: number },
  options: { penalty?: Penalty; deletedAt?: string | null } = {},
): F2lPairSplitSolveRecord {
  return {
    id,
    mode: "f2l_pair_split",
    totalTime: pairs.pair1 + pairs.pair2 + pairs.pair3 + pairs.pair4,
    pair1Time: pairs.pair1,
    pair2Time: pairs.pair2,
    pair3Time: pairs.pair3,
    pair4Time: pairs.pair4,
    scramble: "R U R' U'",
    penalty: options.penalty ?? "none",
    deletedAt: options.deletedAt ?? null,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("getActiveSolves", () => {
  it("excludes soft-deleted solves whose deletedAt is not null", () => {
    const solves: SolveRecord[] = [
      makeNormalSolve("s1", 10000),
      makeNormalSolve("s2", 11000, { deletedAt: "2026-01-01T00:01:00.000Z" }),
      makeNormalSolve("s3", 12000),
    ];

    expect(getActiveSolves(solves).map((solve) => solve.id)).toEqual(["s1", "s3"]);
  });
});

describe("calculateStats", () => {
  it("returns zero count and null stats when solves is empty", () => {
    expect(calculateStats([])).toEqual({
      count: 0,
      average: null,
      ao5: null,
      ao12: null,
      ao50: null,
      ao100: null,
      best: null,
      worst: null,
    });
  });

  it("calculates average, best, and worst for 4 solves without ao5", () => {
    const solves = [
      makeNormalSolve("s1", 10000),
      makeNormalSolve("s2", 12000),
      makeNormalSolve("s3", 11000),
      makeNormalSolve("s4", 13000),
    ];

    expect(calculateStats(solves)).toEqual({
      count: 4,
      average: { value: 11500, isDnf: false },
      ao5: null,
      ao12: null,
      ao50: null,
      ao100: null,
      best: { value: 10000, isDnf: false },
      worst: { value: 13000, isDnf: false },
    });
  });

  it("calculates ao5, rounded mean, best, and worst for 5 solves", () => {
    const solves = [
      makeNormalSolve("s1", 10000),
      makeNormalSolve("s2", 12000),
      makeNormalSolve("s3", 14000),
      makeNormalSolve("s4", 11000),
      makeNormalSolve("s5", 15000),
    ];

    const stats = calculateStats(solves);
    expect(stats.count).toBe(5);
    expect(stats.average).toEqual({ value: 12400, isDnf: false });
    expect(stats.ao5).toEqual({ value: 12333, isDnf: false });
    expect(stats.ao12).toBeNull();
    expect(stats.best).toEqual({ value: 10000, isDnf: false });
    expect(stats.worst).toEqual({ value: 15000, isDnf: false });
  });

  it("calculates ao5 when 1 of 5 solves is DNF and ignores DNF in mean/worst", () => {
    const solves = [
      makeNormalSolve("s1", 10000),
      makeNormalSolve("s2", 12000),
      makeNormalSolve("s3", 11000),
      makeNormalSolve("s4", 15000, { penalty: "DNF" }),
      makeNormalSolve("s5", 13000),
    ];

    const stats = calculateStats(solves);
    expect(stats.ao5).toEqual({ value: 12000, isDnf: false });
    // 気になる: セッション平均(average)・worst は DNF を除外して計算するため、1件以上有効記録があれば DNF にならない
    expect(stats.average).toEqual({ value: 11500, isDnf: false });
    expect(stats.best).toEqual({ value: 10000, isDnf: false });
    expect(stats.worst).toEqual({ value: 13000, isDnf: false });
  });

  it("returns DNF for ao5 when 2 or more of 5 solves are DNF", () => {
    const solves = [
      makeNormalSolve("s1", 10000),
      makeNormalSolve("s2", 12000, { penalty: "DNF" }),
      makeNormalSolve("s3", 11000),
      makeNormalSolve("s4", 15000, { penalty: "DNF" }),
      makeNormalSolve("s5", 13000),
    ];

    expect(calculateStats(solves).ao5).toEqual({ value: null, isDnf: true });
  });

  it("returns DNF for average and null for best and worst when all active solves are DNF", () => {
    const solves = [
      makeNormalSolve("s1", 10000, { penalty: "DNF" }),
      makeNormalSolve("s2", 12000, { penalty: "DNF" }),
    ];

    const stats = calculateStats(solves);
    expect(stats.count).toBe(2);
    expect(stats.average).toEqual({ value: null, isDnf: true });
    expect(stats.best).toBeNull();
    expect(stats.worst).toBeNull();
  });

  it("calculates ao12 from the latest 12 solves and leaves ao50/ao100 null", () => {
    const solves = Array.from({ length: 12 }, (_, index) =>
      makeNormalSolve(`s${index + 1}`, (index + 10) * 1000),
    );

    const stats = calculateStats(solves);
    expect(stats.count).toBe(12);
    expect(stats.average).toEqual({ value: 15500, isDnf: false });
    expect(stats.ao5).toEqual({ value: 12000, isDnf: false });
    expect(stats.ao12).toEqual({ value: 15500, isDnf: false });
    expect(stats.ao50).toBeNull();
    expect(stats.ao100).toBeNull();
    expect(stats.best).toEqual({ value: 10000, isDnf: false });
    expect(stats.worst).toEqual({ value: 21000, isDnf: false });
  });

  it("handles 1 DNF vs 2 DNFs in ao12", () => {
    const oneDnf = Array.from({ length: 12 }, (_, index) =>
      makeNormalSolve(`s${index + 1}`, (index + 10) * 1000, {
        penalty: index === 11 ? "DNF" : "none",
      }),
    );
    const twoDnfs = Array.from({ length: 12 }, (_, index) =>
      makeNormalSolve(`s${index + 1}`, (index + 10) * 1000, {
        penalty: index >= 10 ? "DNF" : "none",
      }),
    );

    // 10000 (best) and DNF (index 11) are trimmed -> average of 11000..20000 = 15500
    expect(calculateStats(oneDnf).ao12).toEqual({ value: 15500, isDnf: false });
    expect(calculateStats(twoDnfs).ao12).toEqual({ value: null, isDnf: true });
  });

  it("adds 2000ms for +2 penalty across mean, ao5, best, and worst", () => {
    const solves = [
      makeNormalSolve("s1", 10000, { penalty: "+2" }),
      makeNormalSolve("s2", 11000),
      makeNormalSolve("s3", 13000),
      makeNormalSolve("s4", 14000),
      makeNormalSolve("s5", 15000),
    ];

    const stats = calculateStats(solves);
    expect(stats.best).toEqual({ value: 11000, isDnf: false });
    expect(stats.worst).toEqual({ value: 15000, isDnf: false });
    expect(stats.average).toEqual({ value: 13000, isDnf: false });
    expect(stats.ao5).toEqual({ value: 13000, isDnf: false });
  });

  it("excludes soft-deleted solves from count, mean, ao5, best, and worst", () => {
    const solves = [
      makeNormalSolve("del-fast", 5000, { deletedAt: "2026-01-01T00:05:00.000Z" }),
      makeNormalSolve("s1", 10000),
      makeNormalSolve("s2", 12000),
      makeNormalSolve("s3", 11000),
      makeNormalSolve("s4", 13000),
      makeNormalSolve("s5", 14000),
      makeNormalSolve("del-slow", 50000, { deletedAt: "2026-01-01T00:06:00.000Z" }),
    ];

    const stats = calculateStats(solves);
    expect(stats.count).toBe(5);
    expect(stats.average).toEqual({ value: 12000, isDnf: false });
    expect(stats.ao5).toEqual({ value: 12000, isDnf: false });
    expect(stats.best).toEqual({ value: 10000, isDnf: false });
    expect(stats.worst).toEqual({ value: 14000, isDnf: false });
  });

  it("does not compute ao5 when soft deletion leaves fewer than 5 active solves", () => {
    const solves = [
      makeNormalSolve("s1", 10000),
      makeNormalSolve("s2", 11000),
      makeNormalSolve("s3", 12000),
      makeNormalSolve("s4", 13000),
      makeNormalSolve("s5", 14000, { deletedAt: "2026-01-01T00:05:00.000Z" }),
    ];

    const stats = calculateStats(solves);
    expect(stats.count).toBe(4);
    expect(stats.ao5).toBeNull();
  });

  it("trims 5% (rounded up) from each end: 1 for ao5/ao12, 3 for ao50, 5 for ao100", () => {
    expect(getTrimCount(5)).toBe(1);
    expect(getTrimCount(12)).toBe(1);
    expect(getTrimCount(50)).toBe(3);
    expect(getTrimCount(100)).toBe(5);
  });

  it("computes ao50 by trimming the 3 best and 3 worst", () => {
    // 新しい順に並ぶ。遅い3件（100秒）と速い3件（1秒）が外れ、残り44件の10秒が平均になる
    const solves = Array.from({ length: 50 }, (_, index) => {
      if (index < 3) return makeNormalSolve(`s${index + 1}`, 100000);
      if (index < 6) return makeNormalSolve(`s${index + 1}`, 1000);
      return makeNormalSolve(`s${index + 1}`, 10000);
    });

    const stats = calculateStats(solves);
    expect(stats.ao50).toEqual({ value: 10000, isDnf: false });
    expect(stats.ao100).toBeNull();
  });

  it("keeps ao50 valid with 3 DNFs and makes it DNF with 4", () => {
    const withDnfs = (dnfs: number) =>
      Array.from({ length: 50 }, (_, index) =>
        makeNormalSolve(`s${index + 1}`, 10000, index < dnfs ? { penalty: "DNF" } : {}),
      );

    expect(calculateStats(withDnfs(3)).ao50).toEqual({ value: 10000, isDnf: false });
    expect(calculateStats(withDnfs(4)).ao50).toEqual({ value: null, isDnf: true });
  });

  it("computes ao100 by trimming the 5 best and 5 worst", () => {
    const solves = Array.from({ length: 100 }, (_, index) => {
      if (index < 5) return makeNormalSolve(`s${index + 1}`, 100000);
      if (index < 10) return makeNormalSolve(`s${index + 1}`, 1000);
      return makeNormalSolve(`s${index + 1}`, 12000);
    });

    expect(calculateStats(solves).ao100).toEqual({ value: 12000, isDnf: false });
  });
});

describe("calculateCfopPhaseStats", () => {
  it("returns zeroed phase stats when no active non-DNF cfop_split solves exist", () => {
    const solves: SolveRecord[] = [
      makeNormalSolve("n1", 10000),
      makeCfopSolve("c-dnf", { cross: 2000, f2l: 5000, oll: 2000, pll: 2000 }, { penalty: "DNF" }),
      makeCfopSolve(
        "c-del",
        { cross: 1500, f2l: 4500, oll: 1500, pll: 1500 },
        { deletedAt: "2026-01-01T00:01:00.000Z" },
      ),
    ];

    expect(calculateCfopPhaseStats(solves)).toEqual({
      cross: { count: 0, average: null, best: null, worst: null },
      f2l: { count: 0, average: null, best: null, worst: null },
      oll: { count: 0, average: null, best: null, worst: null },
      pll: { count: 0, average: null, best: null, worst: null },
    });
  });

  it("calculates average, best, and worst per phase while including +2 solves as raw phase times", () => {
    const solves: SolveRecord[] = [
      makeCfopSolve("c1", { cross: 2000, f2l: 6000, oll: 2500, pll: 3000 }),
      // 気になる: +2 ペナルティの cfop_split 記録はフェーズ統計に含まれ、各フェーズ値には +2 は加算されない
      makeCfopSolve("c2", { cross: 3000, f2l: 8000, oll: 3500, pll: 4000 }, { penalty: "+2" }),
      makeCfopSolve("c3", { cross: 2500, f2l: 7000, oll: 3000, pll: 3500 }),
      makeCfopSolve("c-dnf", { cross: 9000, f2l: 9000, oll: 9000, pll: 9000 }, { penalty: "DNF" }),
      makeCfopSolve(
        "c-del",
        { cross: 1000, f2l: 1000, oll: 1000, pll: 1000 },
        { deletedAt: "2026-01-01T00:02:00.000Z" },
      ),
    ];

    expect(calculateCfopPhaseStats(solves)).toEqual({
      cross: {
        count: 3,
        average: { value: 2500, isDnf: false },
        best: { value: 2000, isDnf: false },
        worst: { value: 3000, isDnf: false },
      },
      f2l: {
        count: 3,
        average: { value: 7000, isDnf: false },
        best: { value: 6000, isDnf: false },
        worst: { value: 8000, isDnf: false },
      },
      oll: {
        count: 3,
        average: { value: 3000, isDnf: false },
        best: { value: 2500, isDnf: false },
        worst: { value: 3500, isDnf: false },
      },
      pll: {
        count: 3,
        average: { value: 3500, isDnf: false },
        best: { value: 3000, isDnf: false },
        worst: { value: 4000, isDnf: false },
      },
    });
  });
});

describe("calculatePracticeStats", () => {
  it("aggregates cross_practice, f2l_practice, f2l_pair_split, and pair1..pair4 stats separately", () => {
    const solves: SolveRecord[] = [
      makeNormalSolve("n1", 9999),
      makeCrossPracticeSolve("cp1", 1500),
      makeCrossPracticeSolve("cp2", 2500, { penalty: "+2" }),
      makeCrossPracticeSolve("cp-del", 500, { deletedAt: "2026-01-01T00:01:00.000Z" }),
      makeF2lPracticeSolve("fp1", 6000),
      makeF2lPracticeSolve("fp2", 8000),
      makeF2lPairSolve("ps1", { pair1: 1000, pair2: 2000, pair3: 3000, pair4: 4000 }),
      makeF2lPairSolve("ps2", { pair1: 1500, pair2: 2500, pair3: 3500, pair4: 4500 }),
      makeF2lPairSolve(
        "ps-dnf",
        { pair1: 9000, pair2: 9000, pair3: 9000, pair4: 9000 },
        { penalty: "DNF" },
      ),
    ];

    const practice = calculatePracticeStats(solves);

    expect(practice.crossPractice.count).toBe(2);
    expect(practice.crossPractice.average).toEqual({ value: 3000, isDnf: false });
    expect(practice.crossPractice.best).toEqual({ value: 1500, isDnf: false });
    expect(practice.crossPractice.worst).toEqual({ value: 4500, isDnf: false });

    expect(practice.f2lPractice.count).toBe(2);
    expect(practice.f2lPractice.average).toEqual({ value: 7000, isDnf: false });

    expect(practice.f2lPairSplit.count).toBe(3);
    expect(practice.f2lPairSplit.average).toEqual({ value: 11000, isDnf: false });

    expect(practice.pairs.pair1).toEqual({
      count: 2,
      average: { value: 1250, isDnf: false },
      best: { value: 1000, isDnf: false },
      worst: { value: 1500, isDnf: false },
    });
    expect(practice.pairs.pair4).toEqual({
      count: 2,
      average: { value: 4250, isDnf: false },
      best: { value: 4000, isDnf: false },
      worst: { value: 4500, isDnf: false },
    });
  });
});
