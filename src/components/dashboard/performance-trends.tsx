import { PERIOD_PRESET_LABELS, formatPeriodRange } from "@/lib/analytics/format";
import { hasTrendActivity, metricHasActivity } from "@/lib/analytics/trends";
import type { AnalyticsKpiSummary, DailyTrendPoint } from "@/lib/analytics/types";
import type { AnalyticsPeriodPreset } from "@/lib/analytics/periods";

import { TrendEmptyState, TrendMetricChart } from "@/components/dashboard/trend-metric-chart";

export function PerformanceTrends({
  preset,
  start,
  end,
  previousStart,
  previousEnd,
  kpis,
  points,
}: {
  preset: AnalyticsPeriodPreset;
  start: string;
  end: string;
  previousStart: string;
  previousEnd: string;
  kpis: AnalyticsKpiSummary | null;
  points: DailyTrendPoint[];
}) {
  const periodLabel = PERIOD_PRESET_LABELS[preset];
  const hasData = kpis !== null && hasTrendActivity(points);

  return (
    <section className="border-t border-white/8 px-5 pt-6 pb-6 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-[13px] text-white/50">Performance trends</h2>
        <p className="text-[13px] text-white/40">
          {periodLabel}
          <span className="mx-2 text-white/20">·</span>
          {formatPeriodRange(start, end)}
          <span className="mx-2 text-white/20">vs</span>
          {formatPeriodRange(previousStart, previousEnd)}
        </p>
      </div>
      {!hasData || !kpis ? (
        <div className="mt-6">
          <TrendEmptyState />
        </div>
      ) : (
        <div className="mt-6 grid gap-x-8 gap-y-8 pb-2 md:grid-cols-2">
          {metricHasActivity(points, "arrivals") ? (
            <TrendMetricChart
              label="Arrivals"
              comparison={kpis.arrivals}
              points={points}
              metric="arrivals"
              accent="#3b6cff"
            />
          ) : (
            <TrendEmptyState />
          )}
          {metricHasActivity(points, "hired") ? (
            <TrendMetricChart
              label="Hired"
              comparison={kpis.hired}
              points={points}
              metric="hired"
              accent="#ff7a18"
            />
          ) : (
            <TrendEmptyState />
          )}
        </div>
      )}
    </section>
  );
}
