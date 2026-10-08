import { cn } from "@/lib/utils";

export function RankMovement({
  movement,
  previousRank,
  inverted = false,
}: {
  movement: number | null;
  previousRank?: number | null;
  inverted?: boolean;
}) {
  const muted = inverted ? "text-white/70" : "text-zinc-500";
  const up = inverted ? "text-emerald-200" : "text-emerald-400";
  const down = inverted ? "text-rose-200" : "text-rose-400";

  if (movement === null) {
    return (
      <span className={cn("text-[11px] tracking-[0.12em] uppercase", muted)}>
        New
      </span>
    );
  }

  if (movement === 0) {
    return <span className={cn("text-[13px] tabular-nums", muted)}>—</span>;
  }

  return (
    <span className={cn("inline-flex items-center gap-1 text-[13px] tabular-nums", movement > 0 ? up : down)}>
      {movement > 0 ? "↑" : "↓"}
      {previousRank ?? Math.abs(movement)}
    </span>
  );
}
