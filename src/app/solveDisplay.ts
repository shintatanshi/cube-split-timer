import type { CfopPhase, Penalty, SolveMode, SolveRecord, SplitDraft, SplitPhase } from "../types";
import type { PhaseStat } from "../lib/stats";
import type { TimerState, WeakPhase } from "./appTypes";
import { CFOP_PHASES, F2L_PAIR_PHASES } from "./constants";

export function buildCompareAnalyzerUrl(solve: SolveRecord): string {
  const params = new URLSearchParams();
  params.set("scramble", solve.scramble);

  if (solve.mode === "cfop_split") {
    params.set(
      "splits",
      [solve.crossTime, solve.f2lTime, solve.ollTime, solve.pllTime]
        .map((value) => Math.max(0, Math.round(value)))
        .join(","),
    );
  }

  params.set("auto", "1");
  return `/analyzer/compare?${params.toString()}`;
}

export function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function nextPenalty(current: Penalty, requested: Penalty): Penalty {
  if (requested === "none") {
    return "none";
  }

  return current === requested ? "none" : requested;
}

export function getSplitTime(splits: SplitDraft[], phase: SplitPhase): number {
  return splits.find((split) => split.phase === phase)?.time ?? 0;
}

export function getModeLabel(mode: SolveMode): string {
  switch (mode) {
    case "normal":
      return "通常";
    case "cfop_split":
      return "CFOP Split";
    case "cross_practice":
      return "Cross Practice";
    case "f2l_practice":
      return "F2L Practice";
    case "f2l_pair_split":
      return "F2L Pair Split";
  }
}

export function getPhaseLabel(phase: SplitPhase): string {
  return (
    [...CFOP_PHASES, ...F2L_PAIR_PHASES].find((entry) => entry.phase === phase)?.label ??
    phase
  );
}

export function formatCrossColorLabel(color: string): string {
  switch (color.toLowerCase()) {
    case "white":
      return "白";
    case "yellow":
      return "黄";
    case "blue":
      return "青";
    case "green":
      return "緑";
    case "red":
      return "赤";
    case "orange":
      return "橙";
    default:
      return color;
  }
}

export function getSavedSplits(solve: SolveRecord): Array<{ key: string; label: string; time: number }> {
  switch (solve.mode) {
    case "cfop_split":
      return [
        { key: "cross", label: "Cross", time: solve.crossTime },
        { key: "f2l", label: "F2L", time: solve.f2lTime },
        { key: "oll", label: "OLL", time: solve.ollTime },
        { key: "pll", label: "PLL", time: solve.pllTime },
      ];
    case "cross_practice":
      return [{ key: "cross", label: `Cross ${formatCrossColorLabel(solve.crossColor)}`, time: solve.crossTime }];
    case "f2l_practice":
      return [{ key: "f2l", label: "F2L", time: solve.f2lTime }];
    case "f2l_pair_split":
      return [
        { key: "pair1", label: "ペア1", time: solve.pair1Time },
        { key: "pair2", label: "ペア2", time: solve.pair2Time },
        { key: "pair3", label: "ペア3", time: solve.pair3Time },
        { key: "pair4", label: "ペア4", time: solve.pair4Time },
      ];
    case "normal":
      return [];
  }
}

export function formatClockTime(isoDate: string): string {
  return new Intl.DateTimeFormat("ja-JP", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoDate));
}

export function getIdleHint(mode: SolveMode, inspectionEnabled = false): string {
  if (inspectionEnabled) {
    return "タイマーかスペースキーを押して離すと15秒インスペクション開始";
  }

  switch (mode) {
    case "normal":
      return "スペースか画面を長押し → 緑で離してスタート";
    case "cfop_split":
      return "長押しでスタート → タップかスペースで Cross・F2L・OLL・PLL を記録";
    case "cross_practice":
      return "長押しでスタート → Cross が終わったらタップかスペース";
    case "f2l_practice":
      return "長押しでスタート → F2L が終わったらタップかスペース";
    case "f2l_pair_split":
      return "長押しでスタート → タップかスペースでペア1〜4を記録";
  }
}

export function canHoldToStartSolve(timerState: TimerState, inspectionEnabled: boolean): boolean {
  if (inspectionEnabled) {
    return timerState === "inspecting";
  }

  return timerState === "idle" || timerState === "finished";
}

export function canTapToStartInspection(timerState: TimerState, inspectionEnabled: boolean): boolean {
  return inspectionEnabled && (timerState === "idle" || timerState === "finished");
}

export function getTimerPrepareHint(
  timerState: TimerState,
  mode: SolveMode,
  inspectionEnabled: boolean,
): string {
  if (timerState === "holding") {
    return "そのまま長押し…";
  }

  if (timerState === "ready") {
    return "離してスタート";
  }

  if (timerState === "inspecting") {
    return "スペースか画面を長押し → 緑で離してスタート";
  }

  return getIdleHint(mode, inspectionEnabled);
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

export function getWeakPhase(cfopStats: Record<CfopPhase, PhaseStat>): WeakPhase | null {
  const averages = CFOP_PHASES.map(({ phase, label }) => ({
    label,
    value: cfopStats[phase].average?.value ?? null,
  })).filter((entry): entry is { label: string; value: number } => entry.value !== null);

  if (averages.length === 0) {
    return null;
  }

  const baseline =
    averages.reduce((sum, entry) => sum + entry.value, 0) / averages.length;
  const slowest = averages.reduce((currentSlowest, entry) =>
    entry.value > currentSlowest.value ? entry : currentSlowest,
  );

  return {
    label: slowest.label,
    average: slowest.value,
    delta: Math.max(0, Math.round(slowest.value - baseline)),
  };
}
