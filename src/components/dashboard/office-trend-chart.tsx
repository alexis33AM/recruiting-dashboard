"use client";

import { useMemo, useState } from "react";

import { formatIsoDate } from "@/lib/analytics/format";
import { polylinePath, yTickValues, type ChartInset, type SeriesPoint } from "@/lib/analytics/trends";
import type { OfficeDailyTrendPoint } from "@/lib/analytics/types";

const WIDTH = 360;
const HEIGHT = 112;
const INSET: ChartInset = { left: 22, right: 8, top: 10, bottom: 16 };
const NIS = "#3b6cff";
const BELGRADE = "#ff7a18";

export function OfficeTrendChart({
  label,
  points,
  metric,
}: {
  label: string;
  points: OfficeDailyTrendPoint[];
  metric: "arrivals" | "hired" | "paid";
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const maxValue = Math.max(
    1,
    ...points.map((point) => {
      if (metric === "arrivals") {
        return Math.max(point.nisArrivals, point.belgradeArrivals);
      }
      if (metric === "hired") {
        return Math.max(point.nisHired, point.belgradeHired);
      }
      return Math.max(point.nisPaid, point.belgradePaid);
    }),
  );
  const ticks = yTickValues(maxValue);
  const nis = useMemo(() => officeSeries(points, metric, "nis", maxValue), [points, metric, maxValue]);
  const belgrade = useMemo(() => officeSeries(points, metric, "belgrade", maxValue), [points, metric, maxValue]);
  const lastIndex = Math.max(points.length - 1, 0);
  const innerWidth = WIDTH - INSET.left - INSET.right;
  const active = activeIndex === null ? null : (points[activeIndex] ?? null);

  return (
    <article className="min-w-0">
      <p className="text-[11px] font-medium tracking-[0.16em] text-white/40">{label}</p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-3 h-[112px] w-full"
        role="img"
        aria-label={`${label} Niš versus Belgrade`}
        onMouseLeave={() => setActiveIndex(null)}
        onMouseMove={(event) => {
          if (points.length === 0) {
            return;
          }
          const rect = event.currentTarget.getBoundingClientRect();
          const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
          const ratio = (x - INSET.left) / innerWidth;
          const index = lastIndex === 0 ? 0 : Math.round(Math.min(1, Math.max(0, ratio)) * lastIndex);
          setActiveIndex(points[index] ? index : null);
        }}
      >
        {ticks.map((tick) => {
          const y = INSET.top + (1 - tick / maxValue) * (HEIGHT - INSET.top - INSET.bottom);
          return (
            <g key={tick}>
              <line x1={INSET.left} x2={WIDTH - INSET.right} y1={y} y2={y} stroke="#ffffff" strokeOpacity="0.06" />
              <text x={0} y={y + 3} fill="#8b93a7" fontSize="9">
                {tick}
              </text>
            </g>
          );
        })}
        {polylinePath(belgrade) ? (
          <path d={polylinePath(belgrade)} fill="none" stroke={BELGRADE} strokeWidth="2" strokeLinecap="round" />
        ) : null}
        {polylinePath(nis) ? (
          <path d={polylinePath(nis)} fill="none" stroke={NIS} strokeWidth="2.25" strokeLinecap="round" />
        ) : null}
      </svg>
      {active ? (
        <p className="mt-2 text-[12px] text-white/50">
          {formatIsoDate(active.date)}
          <span className="ml-3 text-white">
            Niš {metricValue(active, metric, "nis")}
          </span>
          <span className="ml-3 text-white/70">
            Belgrade {metricValue(active, metric, "belgrade")}
          </span>
        </p>
      ) : (
        <p className="mt-2 text-[12px] text-white/35">
          <span className="mr-3" style={{ color: NIS }}>
            Niš
          </span>
          <span style={{ color: BELGRADE }}>Belgrade</span>
        </p>
      )}
    </article>
  );
}

function metricValue(point: OfficeDailyTrendPoint, metric: "arrivals" | "hired" | "paid", office: "nis" | "belgrade") {
  if (metric === "arrivals") {
    return office === "nis" ? point.nisArrivals : point.belgradeArrivals;
  }
  if (metric === "hired") {
    return office === "nis" ? point.nisHired : point.belgradeHired;
  }
  return office === "nis" ? point.nisPaid : point.belgradePaid;
}

function officeSeries(
  points: OfficeDailyTrendPoint[],
  metric: "arrivals" | "hired" | "paid",
  office: "nis" | "belgrade",
  maxValue: number,
): SeriesPoint[] {
  const innerWidth = Math.max(1, WIDTH - INSET.left - INSET.right);
  const innerHeight = Math.max(1, HEIGHT - INSET.top - INSET.bottom);
  const lastIndex = Math.max(points.length - 1, 0);
  const safeMax = Math.max(maxValue, 1);
  return points.map((point) => {
    const value = metricValue(point, metric, office);
    const x = lastIndex === 0 ? INSET.left + innerWidth / 2 : INSET.left + (point.dayIndex / lastIndex) * innerWidth;
    const y = INSET.top + (1 - value / safeMax) * innerHeight;
    return { index: point.dayIndex, x, y, value, date: point.date };
  });
}
