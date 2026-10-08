"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";

import type { CompetitionSnapshot } from "@/lib/analytics/competition";
import type { StandingsViewRow } from "@/lib/analytics/display";
import type { AnalyticsPeriodPreset } from "@/lib/analytics/periods";
import { scoutRaceLines } from "@/lib/analytics/race-copy";
import { buildScoutView } from "@/lib/analytics/scout";
import { cn } from "@/lib/utils";

import { ChartRow } from "@/components/dashboard/chart-row";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { ShortRaces } from "@/components/dashboard/short-races";
import { TheRace } from "@/components/dashboard/the-race";

const PAGE_SIZE = 8;
const PAGE_HOLD_MS = 20_000;

export function RecruiterStandings({
  rows,
  competition,
  preset,
  asOf,
  start,
  end,
}: {
  rows: StandingsViewRow[];
  competition: CompetitionSnapshot;
  preset: AnalyticsPeriodPreset;
  asOf: string;
  start: string;
  end: string;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const indexed = useMemo(() => rows.map((row) => ({ row, haystack: haystack(row) })), [rows]);
  const filtered = useMemo(() => {
    const needle = fold(query.trim());
    if (!needle) {
      return rows;
    }
    return indexed.filter((item) => item.haystack.includes(needle)).map((item) => item.row);
  }, [indexed, query, rows]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const offset = safePage * PAGE_SIZE;
  const visible = filtered.slice(offset, offset + PAGE_SIZE);
  const pageLeader = visible[0];
  const pageRest = visible.slice(1);
  const hoveredVisible = hoveredId !== null && filtered.some((row) => row.recruiterId === hoveredId);
  const raceId = hoveredVisible ? hoveredId : (filtered[0]?.recruiterId ?? null);

  useEffect(() => {
    if (query.trim() || hoveredId || pageCount < 2) {
      return;
    }
    const timer = window.setTimeout(() => {
      setPage((current) => (current + 1) % pageCount);
    }, PAGE_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [query, hoveredId, pageCount, safePage]);

  useEffect(() => {
    const point = { x: 0, y: 0, seen: false };

    function sync() {
      if (!point.seen) {
        return;
      }
      const hit = document.elementFromPoint(point.x, point.y);
      const row = hit?.closest<HTMLElement>("[data-standings-id]");
      setHoveredId(row?.dataset.standingsId ?? null);
    }

    function onMove(event: MouseEvent) {
      point.x = event.clientX;
      point.y = event.clientY;
      point.seen = true;
      sync();
    }

    function onScroll() {
      sync();
    }

    window.addEventListener("mousemove", onMove);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, []);

  return (
    <section className="relative pb-4" onMouseLeave={() => setHoveredId(null)}>
      <DashboardHeader
        preset={preset}
        asOf={asOf}
        start={start}
        end={end}
        search={
          <RecruiterSearch
            query={query}
            matched={filtered.length}
            total={rows.length}
            onQuery={(next) => {
              setQuery(next);
              setPage(0);
              setHoveredId(null);
            }}
          />
        }
      />
      <TheRace rows={rows} recruiterId={raceId} />
      {pageLeader ? (
        <div className="pr-5 sm:pr-8">
          <ChartRow
            row={pageLeader}
            variant={pageLeader.rank === 1 ? "leader" : "entry"}
            active={hoveredId === pageLeader.recruiterId}
            onHover={setHoveredId}
            raceLines={rowRaceLines(rows, pageLeader.recruiterId)}
          />
        </div>
      ) : (
        <div className="pr-5 sm:pr-8">
          <div className={query.trim() ? "px-6 py-8 text-[14px] text-white/45" : "chart-leader flex h-[76px] items-center px-6 text-[14px] text-white/80"}>
            {query.trim() ? "No recruiter matches." : "No recruiter performance for this period."}
          </div>
        </div>
      )}
      <div className="mt-4 space-y-3 pr-5 sm:pr-8">
        {pageRest.map((row) => (
          <ChartRow
            key={row.recruiterId}
            row={row}
            variant="entry"
            active={hoveredId === row.recruiterId}
            onHover={setHoveredId}
            raceLines={rowRaceLines(rows, row.recruiterId)}
          />
        ))}
      </div>
      {filtered.length > PAGE_SIZE ? (
        <StandingsPager
          page={safePage}
          pageCount={pageCount}
          total={filtered.length}
          pageSize={PAGE_SIZE}
          onPage={setPage}
        />
      ) : null}
      <ShortRaces
        todayArrivals={competition.today.arrivals}
        todayHired={competition.today.hired}
        last7Arrivals={competition.last7.arrivals}
        last7Hired={competition.last7.hired}
        streaks={competition.streaks}
        names={rows.map((row) => ({ recruiterId: row.recruiterId, fullName: row.stageName }))}
      />
    </section>
  );
}

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function haystack(row: StandingsViewRow): string {
  return fold([row.stageName, row.realName, row.teamLeader, row.manager, row.office].join("\n"));
}

function RecruiterSearch({
  query,
  matched,
  total,
  onQuery,
}: {
  query: string;
  matched: number;
  total: number;
  onQuery: (query: string) => void;
}) {
  const filtering = query.trim().length > 0;
  return (
    <label className="group flex h-11 w-[min(100%,17.5rem)] shrink-0 rounded-full bg-white/14 p-px transition-[width,background-color] duration-300 ease-out hover:bg-[#3b6cff] focus-within:w-[min(100%,24rem)] focus-within:bg-[#3b6cff] motion-reduce:transition-none">
      <span className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full bg-[#1a1f2e] pr-3 pl-3.5 transition-colors duration-300 ease-out group-focus-within:bg-[#161b2c] motion-reduce:transition-none">
        <Search className="size-4 shrink-0 text-white/55 transition-colors duration-200 ease-out group-focus-within:text-white motion-reduce:transition-none" />
        <input
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && query) {
              event.preventDefault();
              onQuery("");
            }
          }}
          placeholder="Find recruiter"
          aria-label="Find recruiter"
          spellCheck={false}
          className="h-10 min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-white/50"
        />
        <span
          className={cn(
            "shrink-0 text-[12px] text-white/45 tabular-nums transition-opacity duration-200",
            filtering ? "opacity-100" : "pointer-events-none w-0 opacity-0",
          )}
        >
          {filtering ? `${matched}/${total}` : ""}
        </span>
        {filtering ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onQuery("")}
            className="flex size-6 shrink-0 items-center justify-center rounded-full text-white/50 transition-colors duration-150 hover:bg-white/8 hover:text-white"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </span>
    </label>
  );
}

function rowRaceLines(rows: StandingsViewRow[], recruiterId: string): string[] {
  const view = buildScoutView(rows, recruiterId);
  return view ? scoutRaceLines(view) : [];
}

function StandingsPager({
  page,
  pageCount,
  total,
  pageSize,
  onPage,
}: {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onPage: (page: number) => void;
}) {
  const from = page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 px-5 sm:px-8">
      <p className="text-[11px] font-medium tracking-[0.16em] text-white/35">
        {from}–{to} OF {total}
      </p>
      <div className="flex items-center gap-1.5">
        <PagerButton label="Previous page" disabled={page === 0} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="size-4" />
        </PagerButton>
        {Array.from({ length: pageCount }, (_, index) => (
          <button
            key={index}
            type="button"
            aria-label={`Page ${index + 1}`}
            aria-current={index === page ? "page" : undefined}
            onClick={() => onPage(index)}
            className={cn(
              "min-w-8 rounded-full px-2.5 py-1.5 text-[13px] tabular-nums transition",
              index === page ? "bg-[#3b6cff] text-white" : "text-white/45 hover:bg-white/6 hover:text-white",
            )}
          >
            {index + 1}
          </button>
        ))}
        <PagerButton label="Next page" disabled={page >= pageCount - 1} onClick={() => onPage(page + 1)}>
          <ChevronRight className="size-4" />
        </PagerButton>
      </div>
    </div>
  );
}

function PagerButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-8 items-center justify-center rounded-full text-white/45 transition hover:bg-white/6 hover:text-white disabled:pointer-events-none disabled:opacity-25"
    >
      {children}
    </button>
  );
}
