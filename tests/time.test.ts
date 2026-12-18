import { describe, expect, it } from "vitest";
import {
  applyPenalty,
  formatAverage,
  formatDateTime,
  formatSolveTime,
  formatTime,
  getSolveValue,
} from "../src/lib/time";
import type { NormalSolveRecord } from "../src/types";

function makeSolve(
  totalTime: number,
  penalty: NormalSolveRecord["penalty"] = "none",
): NormalSolveRecord {
  return {
    id: "solve-1",
    mode: "normal",
    totalTime,
    scramble: "R U R' U'",
    penalty,
    deletedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("applyPenalty", () => {
  it("keeps timeMs unchanged when penalty is none", () => {
    expect(applyPenalty(12345, "none")).toEqual({ value: 12345, isDnf: false });
  });

  it("adds 2000ms when penalty is +2", () => {
    expect(applyPenalty(12345, "+2")).toEqual({ value: 14345, isDnf: false });
  });

  it("returns null value and isDnf true when penalty is DNF", () => {
    expect(applyPenalty(12345, "DNF")).toEqual({ value: null, isDnf: true });
  });
});

describe("getSolveValue", () => {
  it("applies the solve penalty to totalTime", () => {
    expect(getSolveValue(makeSolve(10500, "none"))).toEqual({ value: 10500, isDnf: false });
    expect(getSolveValue(makeSolve(10500, "+2"))).toEqual({ value: 12500, isDnf: false });
    expect(getSolveValue(makeSolve(10500, "DNF"))).toEqual({ value: null, isDnf: true });
  });
});

describe("formatTime", () => {
  it("formats sub-minute times with three millisecond digits", () => {
    expect(formatTime(0)).toBe("0.000");
    expect(formatTime(1005)).toBe("1.005");
    expect(formatTime(59990)).toBe("59.990");
  });

  it("switches to m:ss.mmm at exactly 60 seconds and above", () => {
    expect(formatTime(60000)).toBe("1:00.000");
    expect(formatTime(125040)).toBe("2:05.040");
  });

  it("formats values over 1 hour as total minutes without an hour unit", () => {
    // 気になる: 1時間(60分)以上でも時(H:)に繰り上げず 60:00.000 のように分表示のままになる
    expect(formatTime(3600000)).toBe("60:00.000");
    expect(formatTime(3661234)).toBe("61:01.234");
  });

  it("clamps negative values to 0.000 and floors fractional milliseconds", () => {
    expect(formatTime(-500)).toBe("0.000");
    expect(formatTime(1234.9)).toBe("1.234");
  });
});

describe("formatSolveTime", () => {
  it("formats a normal solve time", () => {
    expect(formatSolveTime(makeSolve(12345, "none"))).toBe("12.345");
  });

  it("adds 2000ms for +2 without appending a + suffix", () => {
    // 気になる: +2 ペナルティ時は 2000ms 加算後の時間だけを返し "+" の表記は付かない
    expect(formatSolveTime(makeSolve(10000, "+2"))).toBe("12.000");
  });

  it("returns DNF for a DNF solve", () => {
    expect(formatSolveTime(makeSolve(10000, "DNF"))).toBe("DNF");
  });
});

describe("formatAverage", () => {
  it("returns -- when average is null", () => {
    expect(formatAverage(null)).toBe("--");
  });

  it("returns DNF when isDnf is true or value is null", () => {
    expect(formatAverage({ value: null, isDnf: true })).toBe("DNF");
    expect(formatAverage({ value: 12000, isDnf: true })).toBe("DNF");
    expect(formatAverage({ value: null, isDnf: false })).toBe("DNF");
  });

  it("formats numeric TimedValue using formatTime", () => {
    expect(formatAverage({ value: 60000, isDnf: false })).toBe("1:00.000");
  });
});

describe("formatDateTime", () => {
  it("formats an ISO date into MM/DD HH:mm shape", () => {
    expect(formatDateTime("2026-01-02T03:04:00.000Z")).toMatch(/^\d{2}\/\d{2} \d{2}:\d{2}$/);
  });
});
