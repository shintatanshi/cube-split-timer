import type { Penalty, SolveMode, SolveRecord } from "../types";
import type { SaveSolveSessionInput, SolveSessionRow } from "../lib/solveSessions";
import { getSolveValue } from "../lib/time";
import { TIMER_MODES } from "./constants";

export function getLocalSyncNote(solve: SolveRecord): string {
  return `Local solve ID: ${solve.id}`;
}

export function getCloudNoteValue(notes: string | null, label: string): string | null {
  if (!notes) {
    return null;
  }

  const prefix = `${label}:`;
  const part = notes
    .split(" / ")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(prefix));

  return part ? part.slice(prefix.length).trim() : null;
}

export function getCloudLocalSolveId(row: SolveSessionRow): string | null {
  return getCloudNoteValue(row.notes, "Local solve ID");
}

export function getCloudPenalty(row: SolveSessionRow): Penalty {
  const penalty = getCloudNoteValue(row.notes, "Penalty");

  if (row.is_dnf || penalty === "DNF") {
    return "DNF";
  }

  if (penalty === "+2") {
    return "+2";
  }

  return "none";
}

export function isSolveMode(value: string): value is SolveMode {
  return TIMER_MODES.some((entry) => entry.mode === value);
}

export function getCloudBaseTime(row: SolveSessionRow, penalty: Penalty): number {
  const storedTotal = Math.max(0, Math.round(row.total_ms));

  if (penalty === "+2") {
    return Math.max(0, storedTotal - 2000);
  }

  return storedTotal;
}

export function getCloudTime(value: number | null | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.round(value))
    : fallback;
}

export function getCloudPairSplits(row: SolveSessionRow, fallback: number): [number, number, number, number] {
  const rawSplits = getCloudNoteValue(row.notes, "Pair splits");

  if (!rawSplits) {
    return [fallback, 0, 0, 0];
  }

  const values = rawSplits
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isFinite(value))
    .map((value) => Math.max(0, Math.round(value)));

  if (values.length < 4) {
    return [fallback, 0, 0, 0];
  }

  return [values[0], values[1], values[2], values[3]];
}

export function solveSessionRowToSolveRecord(row: SolveSessionRow): SolveRecord | null {
  if (!isSolveMode(row.mode)) {
    return null;
  }

  const penalty = getCloudPenalty(row);
  const totalTime = getCloudBaseTime(row, penalty);
  const baseSolve = {
    id: getCloudLocalSolveId(row) ?? `cloud-${row.id}`,
    mode: row.mode,
    totalTime,
    scramble: row.scramble,
    penalty,
    deletedAt: row.is_deleted ? row.created_at : null,
    createdAt: row.created_at,
  };

  switch (row.mode) {
    case "normal":
      return {
        ...baseSolve,
        mode: "normal",
      };
    case "cfop_split":
      return {
        ...baseSolve,
        mode: "cfop_split",
        crossTime: getCloudTime(row.cross_ms, 0),
        f2lTime: getCloudTime(row.f2l_ms, 0),
        ollTime: getCloudTime(row.oll_ms, 0),
        pllTime: getCloudTime(row.pll_ms, 0),
      };
    case "cross_practice":
      return {
        ...baseSolve,
        mode: "cross_practice",
        crossTime: getCloudTime(row.cross_ms, totalTime),
        crossColor: getCloudNoteValue(row.notes, "Cross color") ?? "white",
      };
    case "f2l_practice":
      return {
        ...baseSolve,
        mode: "f2l_practice",
        f2lTime: getCloudTime(row.f2l_ms, totalTime),
      };
    case "f2l_pair_split": {
      const [pair1Time, pair2Time, pair3Time, pair4Time] = getCloudPairSplits(row, totalTime);

      return {
        ...baseSolve,
        mode: "f2l_pair_split",
        pair1Time,
        pair2Time,
        pair3Time,
        pair4Time,
      };
    }
  }
}

export function buildCloudSolveSessionInput(solve: SolveRecord): SaveSolveSessionInput {
  const solveValue = getSolveValue(solve);
  const notes = [
    solve.penalty !== "none" ? `Penalty: ${solve.penalty}` : null,
    solve.mode === "cross_practice" ? `Cross color: ${solve.crossColor}` : null,
    solve.mode === "f2l_pair_split"
      ? `Pair splits: ${solve.pair1Time}, ${solve.pair2Time}, ${solve.pair3Time}, ${solve.pair4Time}`
      : null,
    getLocalSyncNote(solve),
  ].filter((note): note is string => note !== null);

  return {
    mode: solve.mode,
    scramble: solve.scramble,
    totalMs: solveValue.value ?? solve.totalTime,
    crossMs: "crossTime" in solve ? solve.crossTime : null,
    f2lMs: "f2lTime" in solve ? solve.f2lTime : null,
    ollMs: "ollTime" in solve ? solve.ollTime : null,
    pllMs: "pllTime" in solve ? solve.pllTime : null,
    notes: notes.length > 0 ? notes.join(" / ") : null,
    isDnf: solve.penalty === "DNF",
    createdAt: solve.createdAt,
  };
}

export function getCloudInputFingerprint(input: SaveSolveSessionInput): string {
  return [
    input.mode,
    input.scramble,
    Math.round(input.totalMs),
    input.crossMs == null ? "" : Math.round(input.crossMs),
    input.f2lMs == null ? "" : Math.round(input.f2lMs),
    input.ollMs == null ? "" : Math.round(input.ollMs),
    input.pllMs == null ? "" : Math.round(input.pllMs),
    input.isDnf ? "dnf" : "ok",
    input.createdAt ?? "",
  ].join("|");
}

export function getCloudInputLooseFingerprint(input: SaveSolveSessionInput): string {
  return [
    input.mode,
    input.scramble,
    Math.round(input.totalMs),
    input.crossMs == null ? "" : Math.round(input.crossMs),
    input.f2lMs == null ? "" : Math.round(input.f2lMs),
    input.ollMs == null ? "" : Math.round(input.ollMs),
    input.pllMs == null ? "" : Math.round(input.pllMs),
    input.isDnf ? "dnf" : "ok",
  ].join("|");
}

export function getCloudRowFingerprint(row: SolveSessionRow): string {
  return [
    row.mode,
    row.scramble,
    row.total_ms,
    row.cross_ms ?? "",
    row.f2l_ms ?? "",
    row.oll_ms ?? "",
    row.pll_ms ?? "",
    row.is_dnf ? "dnf" : "ok",
    row.created_at,
  ].join("|");
}

export function getCloudRowLooseFingerprint(row: SolveSessionRow): string {
  return [
    row.mode,
    row.scramble,
    row.total_ms,
    row.cross_ms ?? "",
    row.f2l_ms ?? "",
    row.oll_ms ?? "",
    row.pll_ms ?? "",
    row.is_dnf ? "dnf" : "ok",
  ].join("|");
}
