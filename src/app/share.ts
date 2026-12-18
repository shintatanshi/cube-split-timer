import type { CfopPhase, SolveRecord } from "../types";
import type { TimerStats } from "../lib/stats";
import { formatAverage, formatSolveTime, formatTime } from "../lib/time";
import { getModeLabel } from "./solveDisplay";

export function getPhaseShareTime(solve: SolveRecord, phase: CfopPhase): string {
  if (solve.mode === "cfop_split") {
    const phaseTime = {
      cross: solve.crossTime,
      f2l: solve.f2lTime,
      oll: solve.ollTime,
      pll: solve.pllTime,
    }[phase];

    return formatTime(phaseTime);
  }

  if (phase === "cross" && solve.mode === "cross_practice") {
    return formatTime(solve.crossTime);
  }

  if (phase === "f2l" && solve.mode === "f2l_practice") {
    return formatTime(solve.f2lTime);
  }

  return "--";
}

export function buildSolveShareText(solve: SolveRecord, stats: TimerStats): string {
  return [
    "Cube Split Timer",
    `モード: ${getModeLabel(solve.mode)}`,
    `合計: ${formatSolveTime(solve)}`,
    `Cross: ${getPhaseShareTime(solve, "cross")}`,
    `F2L: ${getPhaseShareTime(solve, "f2l")}`,
    `OLL: ${getPhaseShareTime(solve, "oll")}`,
    `PLL: ${getPhaseShareTime(solve, "pll")}`,
    `スクランブル: ${solve.scramble}`,
    `ペナルティ: ${solve.penalty === "none" ? "なし" : solve.penalty}`,
    `ao5: ${formatAverage(stats.ao5)}`,
    `ao12: ${formatAverage(stats.ao12)}`,
  ].join("\n");
}

export function isSameLocalDate(isoDate: string, targetDate: Date): boolean {
  const date = new Date(isoDate);

  return (
    date.getFullYear() === targetDate.getFullYear() &&
    date.getMonth() === targetDate.getMonth() &&
    date.getDate() === targetDate.getDate()
  );
}

export function buildTodaySummaryShareText(todaySolves: SolveRecord[], todayStats: TimerStats): string {
  const dateLabel = new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return [
    "Cube Split Timer 今日のまとめ",
    dateLabel,
    `回数: ${todayStats.count}`,
    `平均: ${formatAverage(todayStats.average)}`,
    `ベスト: ${formatAverage(todayStats.best)}`,
    `ワースト: ${formatAverage(todayStats.worst)}`,
    `ao5: ${formatAverage(todayStats.ao5)}`,
    `ao12: ${formatAverage(todayStats.ao12)}`,
    todaySolves[0] ? `最新: ${formatSolveTime(todaySolves[0])}` : "最新: --",
  ].join("\n");
}
