import { describe, expect, it } from "vitest";
import {
  buildCloudSolveSessionInput,
  getCloudInputFingerprint,
  getCloudInputLooseFingerprint,
  getCloudRowFingerprint,
  getCloudRowLooseFingerprint,
  solveSessionRowToSolveRecord,
} from "../src/app/cloudSolveMapping";
import type { SaveSolveSessionInput, SolveSessionRow } from "../src/lib/solveSessions";
import type { Penalty, SolveMode, SolveRecord } from "../src/types";

const FIXED_CREATED_AT = "2026-06-01T12:34:56.000Z";
const FIXED_OTHER_CREATED_AT = "2026-06-02T09:00:00.000Z";
const FIXED_SCRAMBLE = "R U R' U' F2 D L2 B2 U' R2 D' F2";

const MODES: SolveMode[] = [
  "normal",
  "cfop_split",
  "cross_practice",
  "f2l_practice",
  "f2l_pair_split",
];

const PENALTIES: Penalty[] = ["none", "+2", "DNF"];

function createSampleSolve(mode: SolveMode, penalty: Penalty): SolveRecord {
  const base = {
    id: `solve-${mode}-${penalty}`,
    totalTime: 12345,
    scramble: FIXED_SCRAMBLE,
    penalty,
    deletedAt: null,
    createdAt: FIXED_CREATED_AT,
  };

  switch (mode) {
    case "normal":
      return {
        ...base,
        mode: "normal",
      };
    case "cfop_split":
      return {
        ...base,
        mode: "cfop_split",
        crossTime: 1850,
        f2lTime: 5600,
        ollTime: 2295,
        pllTime: 2600,
      };
    case "cross_practice":
      return {
        ...base,
        mode: "cross_practice",
        totalTime: 2450,
        crossTime: 2450,
        crossColor: "yellow",
      };
    case "f2l_practice":
      return {
        ...base,
        mode: "f2l_practice",
        totalTime: 8910,
        f2lTime: 8910,
      };
    case "f2l_pair_split":
      return {
        ...base,
        mode: "f2l_pair_split",
        totalTime: 7400,
        pair1Time: 1700,
        pair2Time: 1850,
        pair3Time: 1900,
        pair4Time: 1950,
      };
  }
}

function inputToRow(
  input: SaveSolveSessionInput,
  overrides: Partial<SolveSessionRow> = {},
): SolveSessionRow {
  return {
    id: "cloud-row-1",
    user_id: "user-1",
    mode: input.mode,
    scramble: input.scramble,
    total_ms: Math.round(input.totalMs),
    cross_ms: input.crossMs == null ? null : Math.round(input.crossMs),
    f2l_ms: input.f2lMs == null ? null : Math.round(input.f2lMs),
    oll_ms: input.ollMs == null ? null : Math.round(input.ollMs),
    pll_ms: input.pllMs == null ? null : Math.round(input.pllMs),
    cross_solution: input.crossSolution ?? null,
    notes: input.notes ?? null,
    is_dnf: input.isDnf ?? false,
    is_deleted: false,
    created_at: input.createdAt ?? FIXED_CREATED_AT,
    ...overrides,
  };
}

describe("cloudSolveMapping", () => {
  describe("solve round-trip (5 modes x 3 penalties)", () => {
    for (const mode of MODES) {
      for (const penalty of PENALTIES) {
        it(`restores ${mode} with penalty ${penalty}`, () => {
          const solve = createSampleSolve(mode, penalty);
          const input = buildCloudSolveSessionInput(solve);
          const row = inputToRow(input);
          const restored = solveSessionRowToSolveRecord(row);

          expect(restored).toEqual(solve);
        });
      }
    }
  });

  describe("fingerprints", () => {
    for (const mode of MODES) {
      for (const penalty of PENALTIES) {
        it(`matches strict and loose fingerprints for ${mode} (${penalty})`, () => {
          const solve = createSampleSolve(mode, penalty);
          const input = buildCloudSolveSessionInput(solve);
          const row = inputToRow(input);

          expect(getCloudInputFingerprint(input)).toBe(getCloudRowFingerprint(row));
          expect(getCloudInputLooseFingerprint(input)).toBe(getCloudRowLooseFingerprint(row));
        });
      }
    }

    it("matches loose fingerprint even when createdAt differs", () => {
      const solve = createSampleSolve("cfop_split", "+2");
      const input = buildCloudSolveSessionInput(solve);
      const rowWithDifferentCreatedAt = inputToRow(input, {
        created_at: FIXED_OTHER_CREATED_AT,
      });

      expect(getCloudInputFingerprint(input)).not.toBe(
        getCloudRowFingerprint(rowWithDifferentCreatedAt),
      );
      expect(getCloudInputLooseFingerprint(input)).toBe(
        getCloudRowLooseFingerprint(rowWithDifferentCreatedAt),
      );
    });
  });

  describe("edge cases", () => {
    it("returns null for an unknown mode", () => {
      const input = buildCloudSolveSessionInput(createSampleSolve("normal", "none"));
      const row = inputToRow(input, { mode: "unknown_mode" });

      expect(solveSessionRowToSolveRecord(row)).toBeNull();
    });

    it("uses row.created_at as deletedAt when is_deleted is true", () => {
      // 気になる: buildCloudSolveSessionInput は deletedAt を受け取らない（常に未削除扱い）うえ、
      // solveSessionRowToSolveRecord は is_deleted=true のとき元の削除日時ではなく row.created_at を deletedAt にする。
      const deletedSolve: SolveRecord = {
        ...createSampleSolve("normal", "none"),
        deletedAt: FIXED_OTHER_CREATED_AT,
      };
      const input = buildCloudSolveSessionInput(deletedSolve);
      const deletedRow = inputToRow(input, { is_deleted: true });
      const restored = solveSessionRowToSolveRecord(deletedRow);

      expect(restored?.deletedAt).toBe(FIXED_CREATED_AT);
    });

    it("keeps empty crossColor as empty string instead of falling back to white", () => {
      // 気になる: cross_practice で crossColor が "" だと notes の "Cross color: " から "" が返り、
      // ?? "white" にフォールバックしない（また id 等に " / " があると split で壊れうる）。
      const solve: SolveRecord = {
        ...createSampleSolve("cross_practice", "none"),
        crossColor: "",
      };
      const input = buildCloudSolveSessionInput(solve);
      const row = inputToRow(input);
      const restored = solveSessionRowToSolveRecord(row);

      expect(restored).toEqual(solve);
    });
  });
});
