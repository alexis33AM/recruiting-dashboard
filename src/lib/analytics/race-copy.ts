import { RANK_METRIC_LABEL, type ScoutView } from "@/lib/analytics/scout";
import { gapToPlaceAhead, type RankGap, type RankMetric } from "@/lib/analytics/standings";

export function metricUnit(metric: RankMetric, amount: number): string {
  if (amount === 1 && metric === "arrivals") {
    return "Arrival";
  }
  return RANK_METRIC_LABEL[metric];
}

export function gapAmountLine(gap: RankGap): string {
  return `${gap.amount} ${metricUnit(gap.metric, gap.amount)}`;
}

export function takePlaceLine(gap: RankGap, rank: number): string {
  return `${gapAmountLine(gap)} to take #${rank}`;
}

export function reachPlaceLine(gap: RankGap, rank: number): string {
  return `${gapAmountLine(gap)} to reach #${rank}`;
}

export function leadLine(gap: RankGap): string {
  return `${gapAmountLine(gap)} lead`;
}

export function scoutRaceLines(view: ScoutView): string[] {
  const lines: string[] = [];
  if (view.you.rank === 1) {
    if (view.challenger) {
      lines.push(leadLine(view.challenger));
    }
    if (view.behind) {
      lines.push(`Next #${view.behind.rank} ${view.behind.stageName}`);
    } else {
      lines.push("No recruiter behind");
    }
    return lines;
  }

  const aheadGap = view.ahead ? gapToPlaceAhead(view.you, view.ahead) : null;
  if (view.ahead && aheadGap) {
    lines.push(takePlaceLine(aheadGap, view.ahead.rank));
  } else if (view.ahead) {
    lines.push("Tied on Arrivals, Hired, and Paid");
  }

  const leaderGap = gapToPlaceAhead(view.you, view.leader);
  if (leaderGap && view.ahead?.recruiterId !== view.leader.recruiterId) {
    lines.push(reachPlaceLine(leaderGap, 1));
  }
  return lines;
}
