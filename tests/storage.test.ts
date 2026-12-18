import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearCurrentSolveDraft,
  createSolvesBackup,
  isSolveRecord,
  loadCurrentSolveDraft,
  loadInspectionEnabled,
  loadSolves,
  mergeSolvesById,
  parseSolvesBackup,
  saveCurrentSolveDraft,
  saveInspectionEnabled,
  saveSolves,
  stringifySolvesBackup,
} from "../src/lib/storage";
import type {
  CfopSplitSolveRecord,
  CrossPracticeSolveRecord,
  CurrentSolveDraft,
  F2lPairSplitSolveRecord,
  F2lPracticeSolveRecord,
  NormalSolveRecord,
  SolveRecord,
} from "../src/types";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();

  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function makeNormalSolve(overrides: Partial<NormalSolveRecord> = {}): NormalSolveRecord {
  return {
    id: "n-1",
    mode: "normal",
    totalTime: 12345,
    scramble: "R U R' U'",
    penalty: "none",
    deletedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

const originalLocalStorageDesc = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const originalSessionStorageDesc = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");

describe("storage", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "sessionStorage", {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();

    if (originalLocalStorageDesc) {
      Object.defineProperty(globalThis, "localStorage", originalLocalStorageDesc);
    } else {
      Reflect.deleteProperty(globalThis, "localStorage");
    }

    if (originalSessionStorageDesc) {
      Object.defineProperty(globalThis, "sessionStorage", originalSessionStorageDesc);
    } else {
      Reflect.deleteProperty(globalThis, "sessionStorage");
    }
  });

  describe("isSolveRecord", () => {
    it("accepts valid SolveRecord objects across all 5 modes", () => {
      const normal: NormalSolveRecord = makeNormalSolve({ penalty: "+2" });
      const cfop: CfopSplitSolveRecord = {
        ...makeNormalSolve({ id: "c-1", deletedAt: "2026-01-01T01:00:00.000Z" }),
        mode: "cfop_split",
        crossTime: 2000,
        f2lTime: 6000,
        ollTime: 2000,
        pllTime: 2345,
      };
      const crossPractice: CrossPracticeSolveRecord = {
        ...makeNormalSolve({ id: "cp-1", penalty: "DNF" }),
        mode: "cross_practice",
        crossTime: 2000,
        crossColor: "white",
      };
      const f2lPractice: F2lPracticeSolveRecord = {
        ...makeNormalSolve({ id: "fp-1" }),
        mode: "f2l_practice",
        f2lTime: 7000,
      };
      const f2lPair: F2lPairSplitSolveRecord = {
        ...makeNormalSolve({ id: "ps-1" }),
        mode: "f2l_pair_split",
        pair1Time: 1000,
        pair2Time: 2000,
        pair3Time: 3000,
        pair4Time: 4000,
      };

      expect(isSolveRecord(normal)).toBe(true);
      expect(isSolveRecord(cfop)).toBe(true);
      expect(isSolveRecord(crossPractice)).toBe(true);
      expect(isSolveRecord(f2lPractice)).toBe(true);
      expect(isSolveRecord(f2lPair)).toBe(true);
    });

    it("rejects primitives, null, arrays, and records with missing or invalid base fields", () => {
      expect(isSolveRecord(null)).toBe(false);
      expect(isSolveRecord(undefined)).toBe(false);
      expect(isSolveRecord("solve")).toBe(false);
      expect(isSolveRecord(123)).toBe(false);
      expect(isSolveRecord([])).toBe(false);

      const valid = makeNormalSolve();
      expect(isSolveRecord({ ...valid, id: undefined })).toBe(false);
      expect(isSolveRecord({ ...valid, totalTime: "12345" })).toBe(false);
      expect(isSolveRecord({ ...valid, scramble: 123 })).toBe(false);
      expect(isSolveRecord({ ...valid, penalty: "+4" })).toBe(false);
      expect(isSolveRecord({ ...valid, deletedAt: 0 })).toBe(false);
      expect(isSolveRecord({ ...valid, createdAt: null })).toBe(false);
      expect(isSolveRecord({ ...valid, mode: "unknown" })).toBe(false);
    });

    it("rejects mode-specific records missing required fields", () => {
      const base = makeNormalSolve();
      expect(
        isSolveRecord({
          ...base,
          mode: "cfop_split",
          crossTime: 1000,
          f2lTime: 2000,
          ollTime: 3000,
        }),
      ).toBe(false);
      expect(isSolveRecord({ ...base, mode: "cross_practice", crossTime: 1000 })).toBe(false);
      expect(isSolveRecord({ ...base, mode: "f2l_practice" })).toBe(false);
      expect(
        isSolveRecord({
          ...base,
          mode: "f2l_pair_split",
          pair1Time: 1000,
          pair2Time: 2000,
          pair3Time: 3000,
        }),
      ).toBe(false);
    });
  });

  describe("loadSolves and saveSolves", () => {
    it("returns empty array when storage is empty, broken JSON, or non-array JSON", () => {
      expect(loadSolves()).toEqual([]);

      localStorage.setItem("cubeSplitTimer.solves.v1", "{broken-json");
      expect(loadSolves()).toEqual([]);

      localStorage.setItem("cubeSplitTimer.solves.v1", JSON.stringify({ solves: [] }));
      expect(loadSolves()).toEqual([]);

      localStorage.setItem("cubeSplitTimer.solves.v1", "123");
      expect(loadSolves()).toEqual([]);
    });

    it("filters out invalid items when loading a mixed array", () => {
      const valid = makeNormalSolve({ id: "valid-1" });
      localStorage.setItem(
        "cubeSplitTimer.solves.v1",
        JSON.stringify([valid, { id: "broken" }, null]),
      );

      expect(loadSolves()).toEqual([valid]);
    });

    it("isolates saved solves per userId and guest key", () => {
      const guestSolves: SolveRecord[] = [makeNormalSolve({ id: "guest-1" })];
      const userASolves: SolveRecord[] = [makeNormalSolve({ id: "user-a-1" })];
      const userBSolves: SolveRecord[] = [makeNormalSolve({ id: "user-b-1" })];

      saveSolves(guestSolves);
      saveSolves(userASolves, "user-a");
      saveSolves(userBSolves, "user-b");

      expect(loadSolves()).toEqual(guestSolves);
      expect(loadSolves(null)).toEqual(guestSolves);
      expect(loadSolves("user-a")).toEqual(userASolves);
      expect(loadSolves("user-b")).toEqual(userBSolves);
    });
  });

  describe("backup functions", () => {
    it("creates backup metadata with exportedAt and round-trips through stringify/parse", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-02-03T04:05:06.000Z"));

      const solves: SolveRecord[] = [
        makeNormalSolve({ id: "s1", totalTime: 9876 }),
        {
          ...makeNormalSolve({ id: "s2", totalTime: 15000 }),
          mode: "cfop_split",
          crossTime: 2000,
          f2lTime: 7000,
          ollTime: 3000,
          pllTime: 3000,
        },
      ];

      expect(createSolvesBackup(solves)).toEqual({
        app: "cube-split-timer",
        version: 1,
        exportedAt: "2026-02-03T04:05:06.000Z",
        solves,
      });

      const serialized = stringifySolvesBackup(solves);
      expect(parseSolvesBackup(serialized)).toEqual(solves);
    });

    it("parses a plain array backup and filters invalid items", () => {
      const valid = makeNormalSolve({ id: "s1" });
      expect(parseSolvesBackup(JSON.stringify([valid, { invalid: true }]))).toEqual([valid]);
      expect(parseSolvesBackup(JSON.stringify({ solves: [] }))).toEqual([]);
    });

    it("throws on malformed JSON, unrecognized shape, or all-invalid solves", () => {
      expect(() => parseSolvesBackup("{bad-json")).toThrow();
      expect(() => parseSolvesBackup(JSON.stringify({ hello: "world" }))).toThrow(
        "Cube Split Timerの履歴データではありません。",
      );
      expect(() => parseSolvesBackup(JSON.stringify({ solves: [{ id: "bad" }] }))).toThrow(
        "読み込める記録がありませんでした。",
      );
    });
  });

  describe("mergeSolvesById", () => {
    it("deduplicates by id keeping currentSolves over importedSolves and sorts newest first", () => {
      const current = [
        makeNormalSolve({
          id: "shared",
          totalTime: 10000,
          createdAt: "2026-01-01T00:02:00.000Z",
        }),
        makeNormalSolve({
          id: "current-only",
          totalTime: 11000,
          createdAt: "2026-01-01T00:01:00.000Z",
        }),
      ];
      const imported = [
        makeNormalSolve({
          id: "shared",
          totalTime: 99999,
          createdAt: "2026-01-01T00:05:00.000Z",
        }),
        makeNormalSolve({
          id: "imported-only",
          totalTime: 12000,
          createdAt: "2026-01-01T00:03:00.000Z",
        }),
      ];

      const merged = mergeSolvesById(current, imported);
      expect(merged.map((solve) => solve.id)).toEqual([
        "imported-only",
        "shared",
        "current-only",
      ]);
      expect(merged.find((solve) => solve.id === "shared")?.totalTime).toBe(10000);
    });
  });

  describe("loadInspectionEnabled and saveInspectionEnabled", () => {
    it("defaults to false and persists boolean values", () => {
      expect(loadInspectionEnabled()).toBe(false);

      saveInspectionEnabled(true);
      expect(loadInspectionEnabled()).toBe(true);

      saveInspectionEnabled(false);
      expect(loadInspectionEnabled()).toBe(false);

      localStorage.setItem("cubeSplitTimer.inspection.v1", "yes");
      expect(loadInspectionEnabled()).toBe(false);
    });

    it("handles localStorage errors gracefully without throwing", () => {
      Object.defineProperty(globalThis, "localStorage", {
        value: {
          getItem() {
            throw new Error("denied");
          },
          setItem() {
            throw new Error("quota");
          },
        },
        configurable: true,
        writable: true,
      });

      expect(loadInspectionEnabled()).toBe(false);
      expect(() => saveInspectionEnabled(true)).not.toThrow();
    });
  });

  describe("currentSolveDraft helpers", () => {
    it("saves, loads, and clears CurrentSolveDraft", () => {
      expect(loadCurrentSolveDraft()).toBeNull();

      const draft: CurrentSolveDraft = {
        status: "running",
        mode: "cfop_split",
        startTime: 1000,
        scramble: "R U R' U'",
        splits: [{ phase: "cross", time: 2000, cumulativeTime: 2000 }],
      };

      saveCurrentSolveDraft(draft);
      expect(loadCurrentSolveDraft()).toEqual(draft);

      clearCurrentSolveDraft();
      expect(loadCurrentSolveDraft()).toBeNull();
    });

    it("returns null on broken JSON or invalid draft shape", () => {
      sessionStorage.setItem("cubeSplitTimer.currentSolveDraft.v1", "{bad");
      expect(loadCurrentSolveDraft()).toBeNull();

      sessionStorage.setItem(
        "cubeSplitTimer.currentSolveDraft.v1",
        JSON.stringify({
          status: "stopped",
          mode: "normal",
          startTime: 1000,
          scramble: "R U",
          splits: [],
        }),
      );
      expect(loadCurrentSolveDraft()).toBeNull();

      sessionStorage.setItem(
        "cubeSplitTimer.currentSolveDraft.v1",
        JSON.stringify({
          status: "running",
          mode: "normal",
          startTime: 1000,
          scramble: "R U",
          splits: [{ phase: "invalid", time: 100, cumulativeTime: 100 }],
        }),
      );
      // 気になる: 壊れた splits は null にならず、古い形式の扱いで splits を空にして読み込まれる
      expect(loadCurrentSolveDraft()).toEqual({
        status: "running",
        mode: "normal",
        startTime: 1000,
        scramble: "R U",
        splits: [],
      });
    });

    it("migrates legacy draft without mode to normal mode with empty splits", () => {
      // 気になる: レガシー形式の draft を読み込む際、splits に要素が入っていても空配列 [] にリセットされる
      sessionStorage.setItem(
        "cubeSplitTimer.currentSolveDraft.v1",
        JSON.stringify({
          status: "running",
          startTime: 500,
          scramble: "F R U",
          splits: [{ phase: "cross", time: 1000, cumulativeTime: 1000 }],
        }),
      );

      expect(loadCurrentSolveDraft()).toEqual({
        status: "running",
        mode: "normal",
        startTime: 500,
        scramble: "F R U",
        splits: [],
      });
    });
  });
});
