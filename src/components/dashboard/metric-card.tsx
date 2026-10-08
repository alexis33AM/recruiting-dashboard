import type { MetricComparison } from "@/lib/analytics/types";
import { formatPercentageChange, formatSignedInteger } from "@/lib/analytics/format";
import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  metric,
}: {
  label: string;
  metric: MetricComparison;
}) {
  const tone =
    metric.delta > 0 ? "text-positive" : metric.delta < 0 ? "text-negative" : "text-muted-foreground";

  return (
    <div className="min-w-0 border-r border-border px-4 py-3 last:border-r-0">
      <p className="text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 font-mono text-[28px] leading-none font-medium tracking-tight tabular-nums">
        {metric.current}
      </p>
      <p className={cn("mt-2 text-[11px] tabular-nums", tone)}>
        {formatSignedInteger(metric.delta)} vs previous
        <span className="ml-2 text-muted-foreground">{formatPercentageChange(metric.percentageChange)}</span>
      </p>
      <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">{metric.previous} previous</p>
    </div>
  );
}
