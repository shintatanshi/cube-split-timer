import { useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { SolveRecord } from "../types";
import type { PhaseStat, TimerStats } from "../lib/stats";
import { formatAverage, formatDateTime, formatSolveTime, formatTime, getSolveValue } from "../lib/time";
import type { TimerSidePanelTab } from "../app/appTypes";
import { formatClockTime, getSavedSplits } from "../app/solveDisplay";

export interface StatCardProps {
  label: string;
  value: string;
}

export function StatCard({ label, value }: StatCardProps) {
  return (
    <article className="stat-card">
      <p>{label}</p>
      <strong>{value}</strong>
    </article>
  );
}

export interface TimerSidePanelProps {
  activeTab: TimerSidePanelTab;
  onTabChange: (tab: TimerSidePanelTab) => void;
  recentChartSolves: SolveRecord[];
  recentSolves: SolveRecord[];
  stats: TimerStats;
}

export function TimerSidePanel({
  activeTab,
  onTabChange,
  recentChartSolves,
  recentSolves,
  stats,
}: TimerSidePanelProps) {
  return (
    <aside
      className="home-side-panel timer-insight-panel"
      aria-label="記録と統計"
      data-testid="recording-split-panel"
    >
      <div className="timer-insight-tabs" role="tablist" aria-label="履歴・統計タブ">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "history"}
          onClick={() => onTabChange("history")}
        >
          履歴
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "stats"}
          onClick={() => onTabChange("stats")}
        >
          統計
        </button>
      </div>

      {activeTab === "history" ? (
        <TimerHistoryPanel recentSolves={recentSolves} stats={stats} />
      ) : (
        <TimerStatsPanel recentChartSolves={recentChartSolves} stats={stats} />
      )}
    </aside>
  );
}

export interface TimerHistoryPanelProps {
  recentSolves: SolveRecord[];
  stats: TimerStats;
}

export function TimerHistoryPanel({ recentSolves, stats }: TimerHistoryPanelProps) {
  const bestValue = stats.best?.value ?? null;
  const visibleSolves = recentSolves.slice(0, 12);

  return (
    <section
      className="timer-insight-content"
      role="tabpanel"
      aria-label="最近の履歴"
      data-testid="recording-history"
    >
      {visibleSolves.length === 0 ? (
        <p className="timer-insight-empty">まだ履歴がありません。</p>
      ) : (
        <ol className="timer-mini-history">
          {visibleSolves.map((solve, index) => {
            const value = getSolveValue(solve);
            const isBest =
              bestValue !== null && value.value !== null && value.value === bestValue;

            return (
              <li className={isBest ? "is-best" : ""} key={solve.id}>
                <span className="timer-mini-history-rank">{index + 1}</span>
                <span className="timer-mini-history-dot" aria-hidden="true" />
                <strong>{formatSolveTime(solve)}</strong>
                <time dateTime={solve.createdAt}>{formatClockTime(solve.createdAt)}</time>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export interface TimerStatsPanelProps {
  recentChartSolves: SolveRecord[];
  stats: TimerStats;
}

export function TimerStatsPanel({ recentChartSolves, stats }: TimerStatsPanelProps) {
  return (
    <section
      className="timer-insight-content timer-stats-panel"
      role="tabpanel"
      aria-label="統計"
      data-testid="recording-stats"
    >
      <TimerTrendChart solves={recentChartSolves} />
      <div className="timer-stat-grid" aria-label="セッション統計">
        <TimerMiniStat label="ベスト" value={formatAverage(stats.best)} featured />
        <TimerMiniStat label="ao5" value={formatAverage(stats.ao5)} />
        <TimerMiniStat label="ao12" value={formatAverage(stats.ao12)} />
        <TimerMiniStat label="平均" value={formatAverage(stats.average)} />
        <TimerMiniStat label="ao50" value={formatAverage(stats.ao50)} />
        <TimerMiniStat label="回数" value={String(stats.count)} />
      </div>
    </section>
  );
}

export interface TimerMiniStatProps {
  label: string;
  value: string;
  featured?: boolean;
}

export function TimerMiniStat({ label, value, featured = false }: TimerMiniStatProps) {
  return (
    <article className={featured ? "timer-mini-stat is-featured" : "timer-mini-stat"}>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

export interface TimerTrendChartProps {
  solves: SolveRecord[];
}

export function TimerTrendChart({ solves }: TimerTrendChartProps) {
  const chartPoints = getTimerTrendPoints(solves);
  const path = createSmoothPath(chartPoints);
  const [hoveredPoint, setHoveredPoint] = useState<TimerTrendPoint | null>(null);
  const areaPath =
    chartPoints.length >= 2
      ? `${path} L ${chartPoints[chartPoints.length - 1].x} 96 L ${chartPoints[0].x} 96 Z`
      : "";
  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (chartPoints.length === 0) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const pointerX = ((event.clientX - bounds.left) / bounds.width) * 320;
    const nearestPoint = chartPoints.reduce((nearest, point) =>
      Math.abs(point.x - pointerX) < Math.abs(nearest.x - pointerX) ? point : nearest,
    );

    setHoveredPoint(nearestPoint);
  };
  const tooltipX =
    hoveredPoint === null ? 0 : Math.min(234, Math.max(8, hoveredPoint.x + 10));
  const tooltipY =
    hoveredPoint === null
      ? 0
      : Math.min(68, Math.max(8, hoveredPoint.y + (hoveredPoint.y < 52 ? 12 : -42)));

  return (
    <article className="timer-trend-card">
      <p className="eyebrow">タイムの推移</p>
      {chartPoints.length < 2 ? (
        <div className="timer-trend-empty">2件以上の記録でグラフを表示します。</div>
      ) : (
        <svg
          className="timer-trend-chart"
          viewBox="0 0 320 104"
          role="img"
          aria-label="直近タイムの推移"
          onPointerLeave={() => setHoveredPoint(null)}
          onPointerMove={handlePointerMove}
        >
          <rect className="timer-trend-hit-area" width="320" height="104" />
          <path className="timer-trend-area" d={areaPath} />
          <path className="timer-trend-line" d={path} />
          {chartPoints.map((point) => (
            <circle
              className={
                hoveredPoint?.id === point.id
                  ? "timer-trend-point timer-trend-point-active"
                  : "timer-trend-point"
              }
              cx={point.x}
              cy={point.y}
              key={point.id}
              r="2.7"
            />
          ))}
          {hoveredPoint && (
            <g className="timer-trend-tooltip" aria-hidden="true">
              <line x1={hoveredPoint.x} x2={hoveredPoint.x} y1="6" y2="98" />
              <circle cx={hoveredPoint.x} cy={hoveredPoint.y} r="5.6" />
              <g transform={`translate(${tooltipX} ${tooltipY})`}>
                <rect width="78" height="30" rx="8" />
                <text x="10" y="20">
                  {hoveredPoint.timeLabel}
                </text>
              </g>
            </g>
          )}
        </svg>
      )}
    </article>
  );
}

export interface TimerTrendPoint {
  id: string;
  timeLabel: string;
  x: number;
  y: number;
}

export function getTimerTrendPoints(solves: SolveRecord[]): TimerTrendPoint[] {
  const width = 320;
  const height = 96;
  const paddingX = 8;
  const paddingY = 18;
  const timedSolves = solves
    .slice(0, 20)
    .reverse()
    .map((solve) => ({ solve, value: getSolveValue(solve).value }))
    .filter((entry): entry is { solve: SolveRecord; value: number } => entry.value !== null);

  if (timedSolves.length === 0) {
    return [];
  }

  if (timedSolves.length === 1) {
    return [
      {
        id: timedSolves[0].solve.id,
        timeLabel: `${formatTime(timedSolves[0].value)}s`,
        x: width / 2,
        y: height / 2,
      },
    ];
  }

  const minValue = Math.min(...timedSolves.map((entry) => entry.value));
  const maxValue = Math.max(...timedSolves.map((entry) => entry.value));
  const range = Math.max(1, maxValue - minValue);
  const usableWidth = width - paddingX * 2;
  const usableHeight = height - paddingY * 2;

  return timedSolves.map((entry, index) => ({
    id: entry.solve.id,
    timeLabel: `${formatTime(entry.value)}s`,
    x: paddingX + (usableWidth * index) / (timedSolves.length - 1),
    y: paddingY + ((entry.value - minValue) / range) * usableHeight,
  }));
}

export function createSmoothPath(points: TimerTrendPoint[]): string {
  if (points.length === 0) {
    return "";
  }

  if (points.length === 1) {
    return `M ${points[0].x} ${points[0].y}`;
  }

  const controlPoint = (
    current: TimerTrendPoint,
    previous: TimerTrendPoint | undefined,
    next: TimerTrendPoint | undefined,
    reverse = false,
  ) => {
    const previousPoint = previous ?? current;
    const nextPoint = next ?? current;
    const angle =
      Math.atan2(nextPoint.y - previousPoint.y, nextPoint.x - previousPoint.x) +
      (reverse ? Math.PI : 0);
    const length = Math.hypot(nextPoint.x - previousPoint.x, nextPoint.y - previousPoint.y) * 0.16;

    return {
      x: current.x + Math.cos(angle) * length,
      y: current.y + Math.sin(angle) * length,
    };
  };

  return points.reduce((path, point, index) => {
    if (index === 0) {
      return `M ${point.x} ${point.y}`;
    }

    const previous = points[index - 1];
    const controlStart = controlPoint(previous, points[index - 2], point);
    const controlEnd = controlPoint(point, previous, points[index + 1], true);

    return `${path} C ${controlStart.x} ${controlStart.y}, ${controlEnd.x} ${controlEnd.y}, ${point.x} ${point.y}`;
  }, "");
}

export interface PracticeStatCardProps {
  title: string;
  stats: TimerStats;
}

export function PracticeStatCard({ title, stats }: PracticeStatCardProps) {
  return (
    <article className="practice-card">
      <div className="practice-card-heading">
        <h3>{title}</h3>
        <span>{stats.count}</span>
      </div>
      <dl>
        <div>
          <dt>平均</dt>
          <dd>{formatAverage(stats.average)}</dd>
        </div>
        <div>
          <dt>ao5</dt>
          <dd>{formatAverage(stats.ao5)}</dd>
        </div>
        <div>
          <dt>ao12</dt>
          <dd>{formatAverage(stats.ao12)}</dd>
        </div>
        <div>
          <dt>ベスト</dt>
          <dd>{formatAverage(stats.best)}</dd>
        </div>
      </dl>
    </article>
  );
}

export interface PracticeHistoryProps {
  title: string;
  solves: SolveRecord[];
}

export function PracticeHistory({ title, solves }: PracticeHistoryProps) {
  return (
    <article className="practice-history-card">
      <h3>{title}</h3>
      {solves.length === 0 ? (
        <p className="practice-empty">まだ記録がありません</p>
      ) : (
        <ol>
          {solves.map((solve) => (
            <li key={solve.id}>
              <div>
                <strong>{formatSolveTime(solve)}</strong>
                <span>{formatDateTime(solve.createdAt)}</span>
              </div>
              {getSavedSplits(solve).length > 0 && (
                <p>
                  {getSavedSplits(solve)
                    .map((split) => `${split.label} ${formatTime(split.time)}`)
                    .join(" / ")}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}

export interface RecentChartProps {
  solves: SolveRecord[];
}

export function RecentChart({ solves }: RecentChartProps) {
  const chartSolves = solves.slice().reverse();
  const solveValues = chartSolves.map(getSolveValue);
  const timeValues = solveValues
    .map((value) => value.value)
    .filter((value): value is number => value !== null);
  const minValue = timeValues.length > 0 ? Math.min(...timeValues) : 0;
  const maxValue = timeValues.length > 0 ? Math.max(...timeValues) : 0;
  const range = Math.max(1, maxValue - minValue);

  return (
    <article className="recent-chart-card" aria-label="直近50回グラフ">
      <div className="analysis-subheading">
        <p className="eyebrow">直近50回</p>
        <h3>直近50回グラフ</h3>
      </div>
      {chartSolves.length === 0 ? (
        <p className="practice-empty">まだ記録がありません</p>
      ) : (
        <>
          <div className="recent-chart" role="img" aria-label="直近50回のタイム推移">
            {chartSolves.map((solve, index) => {
              const value = solveValues[index];
              const timeValue = value.value;
              const isDnf = timeValue === null;
              const height = timeValue === null
                ? 100
                : 24 + Math.round(((timeValue - minValue) / range) * 76);

              return (
                <span
                  className={isDnf ? "chart-bar chart-bar-dnf" : "chart-bar"}
                  key={solve.id}
                  style={{ height: `${height}%` }}
                  title={`${formatDateTime(solve.createdAt)} ${formatSolveTime(solve)}`}
                />
              );
            })}
          </div>
          <div className="chart-meta">
            <span>古い順</span>
            <span>新しい順</span>
          </div>
        </>
      )}
    </article>
  );
}

export interface PhaseStatCardProps {
  label: string;
  stat: PhaseStat;
}

export function PhaseStatCard({ label, stat }: PhaseStatCardProps) {
  return (
    <article className="phase-card">
      <div className="phase-card-heading">
        <h3>{label}</h3>
        <span>{stat.count}</span>
      </div>
      <dl>
        <div>
          <dt>平均</dt>
          <dd>{formatAverage(stat.average)}</dd>
        </div>
        <div>
          <dt>ベスト</dt>
          <dd>{formatAverage(stat.best)}</dd>
        </div>
        <div>
          <dt>ワースト</dt>
          <dd>{formatAverage(stat.worst)}</dd>
        </div>
      </dl>
    </article>
  );
}
