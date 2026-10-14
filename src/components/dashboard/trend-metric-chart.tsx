"use client";

import { useMemo, useState } from "react";

import { formatIsoDate, formatPercentageChange } from "@/lib/analytics/format";
import {
  polylinePath,
  seriesCoordinates,
  trendMax,
  yTickValues,
} from "@/lib/analytics/trends";
import type { DailyTrendPoint, MetricComparison } from "@/lib/analytics/types";

const WIDTH = 360;
const HEIGHT = 128;
const INSET = { left: 26, right: 10, top: 12, bottom: 22 };

export function TrendMetricChart({
  label,
  comparison,
  points,
  metric,
  accent,
}: {
  label: string;
  comparison: MetricComparison;
  points: DailyTrendPoint[];
  metric: "arrivals" | "hired";
  accent: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const maxValue = Math.max(trendMax(points, metric), 1);
  const ticks = yTickValues(maxValue);
  const current = useMemo(
    () => seriesCoordinates(points, metric, "current", WIDTH, HEIGHT, INSET, maxValue),
    [points, metric, maxValue],
  );
  const previous = useMemo(
    () => seriesCoordinates(points, metric, "previous", WIDTH, HEIGHT, INSET, maxValue),
    [points, metric, maxValue],
  );
  const innerWidth = WIDTH - INSET.left - INSET.right;
  const lastIndex = Math.max(points.length - 1, 0);

  const activePoint = activeIndex === null ? null : (points[activeIndex] ?? null);
  const currentDot = current[0];
  const previousDot = previous[0];
  const percent = formatPercentageChange(comparison.percentageChange);
  const down = comparison.delta < 0;
  const up = comparison.delta > 0;
  const activeX =
    activePoint === null
      ? null
      : lastIndex === 0
        ? INSET.left + innerWidth / 2
        : INSET.left + (activePoint.dayIndex / lastIndex) * innerWidth;

  function indexFromClientX(clientX: number, target: SVGSVGElement) {
    if (points.length === 0) {
      return null;
    }
    if (lastIndex === 0) {
      return 0;
    }
    const rect = target.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * WIDTH;
    const ratio = (x - INSET.left) / innerWidth;
    const index = Math.round(Math.min(1, Math.max(0, ratio)) * lastIndex);
    return points[index] ? index : null;
  }

  return (
    <article className="min-w-0">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[13px] text-white/45">{label}</p>
          <p className="mt-1 text-[28px] font-semibold leading-none tracking-tight text-white tabular-nums">{comparison.current}</p>
        </div>
        <p className="pt-0.5 text-right text-[12px] leading-5 text-white/45">
          <span className="text-white/75">
            {up ? "↑ " : down ? "↓ " : ""}
            {percent}
          </span>
          <span className="block">vs previous period</span>
        </p>
      </div>
      <div className="relative mt-4">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="aspect-[360/128] h-auto w-full overflow-visible"
          role="img"
          aria-label={`${label} trend`}
          onMouseLeave={() => setActiveIndex(null)}
          onMouseMove={(event) => setActiveIndex(indexFromClientX(event.clientX, event.currentTarget))}
        >
          {ticks.map((tick) => {
            const y = INSET.top + (1 - tick / maxValue) * (HEIGHT - INSET.top - INSET.bottom);
            return (
              <g key={tick}>
                <line
                  x1={INSET.left}
                  x2={WIDTH - INSET.right}
                  y1={y}
                  y2={y}
                  stroke="#ffffff"
                  strokeOpacity="0.06"
                />
                <text x={0} y={y + 3} fill="#8b93a7" fontSize="9">
                  {tick}
                </text>
              </g>
            );
          })}
          {polylinePath(previous) ? (
            <path
              d={polylinePath(previous)}
              fill="none"
              stroke="#8b93a7"
              strokeWidth="1.5"
              strokeDasharray="3 5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {polylinePath(current) ? (
            <path
              d={polylinePath(current)}
              fill="none"
              stroke={accent}
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {current.length === 1 && currentDot ? (
            <circle cx={currentDot.x} cy={currentDot.y} r="3.5" fill={accent} />
          ) : null}
          {previous.length === 1 && previousDot ? (
            <circle cx={previousDot.x} cy={previousDot.y} r="3" fill="#8b93a7" />
          ) : null}
          {activeX !== null ? (
            <line
              x1={activeX}
              x2={activeX}
              y1={INSET.top}
              y2={HEIGHT - INSET.bottom}
              stroke="#ffffff"
              strokeOpacity="0.18"
            />
          ) : null}
        </svg>
        {activePoint ? (
          <div className="pointer-events-none absolute top-0 right-0 bg-[#1a1f2e] px-2.5 py-1.5 text-[12px] leading-5 text-white">
            {activePoint.currentDate ? (
              <p>
                {formatIsoDate(activePoint.currentDate)}{" "}
                <span className="text-white">
                  {metric === "arrivals" ? activePoint.arrivalsCurrent : activePoint.hiredCurrent}
                </span>
              </p>
            ) : null}
            {activePoint.previousDate ? (
              <p className={activePoint.currentDate ? "text-white/55" : undefined}>
                {formatIsoDate(activePoint.previousDate)}{" "}
                <span>
                  {metric === "arrivals" ? activePoint.arrivalsPrevious : activePoint.hiredPrevious}
                </span>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function TrendEmptyState() {
  return (
    <div className="py-4">
      <p className="text-[13px] text-white/45">No trend data</p>
      <p className="mt-2 text-[13px] text-white/40">Not enough recruiting activity to display a trend.</p>
    </div>
  );
}
