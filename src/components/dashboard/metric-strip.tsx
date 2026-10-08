import type { MetricComparison } from "@/lib/analytics/types";
import { formatPercentageChange, formatSignedInteger } from "@/lib/analytics/format";
import { cn } from "@/lib/utils";

function Pill({
  label,
  metric,
}: {
  label: string;
  metric: MetricComparison | null;
}) {
  const delta = metric?.delta ?? 0;
  const tone = !metric
    ? "text-white/50"
    : delta > 0
      ? "text-emerald-300"
      : delta < 0
        ? "text-rose-300"
        : "text-white/50";

  return (
    <div className="min-w-[7.5rem] rounded-full border border-white/10 bg-black/25 px-4 py-2 text-left">
      <p className="text-[9px] tracking-[0.16em] text-white/55 uppercase">{label}</p>
      <p className="font-mono text-[18px] leading-none font-medium tabular-nums text-white">{metric ? metric.current : "—"}</p>
      <p className={cn("mt-1 font-mono text-[10px] tabular-nums", tone)}>
        {metric ? `${formatSignedInteger(metric.delta)}  ${formatPercentageChange(metric.percentageChange)}` : "—"}
      </p>
    </div>
  );
}

export function MetricStrip({
  kpis,
}: {
  kpis: {
    activeDrivers: MetricComparison;
    arrivals: MetricComparison;
    hired: MetricComparison;
    paid: MetricComparison;
  } | null;
}) {
  return (
    <div className="flex flex-nowrap justify-center gap-2 overflow-x-auto">
      <Pill label="Active" metric={kpis?.activeDrivers ?? null} />
      <Pill label="Arrivals" metric={kpis?.arrivals ?? null} />
      <Pill label="Hired" metric={kpis?.hired ?? null} />
      <Pill label="Paid" metric={kpis?.paid ?? null} />
    </div>
  );
}
