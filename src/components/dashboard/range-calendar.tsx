"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { formatIsoDate, formatPeriodRange } from "@/lib/analytics/format";
import { inclusiveDayCount } from "@/lib/analytics/periods";
import { addCalendarDays } from "@/lib/dates";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

export function RangeCalendar({
  start,
  end,
  asOf,
  onApply,
}: {
  start: string;
  end: string;
  asOf: string;
  onApply: (start: string, end: string) => void;
}) {
  const [draftStart, setDraftStart] = useState(start);
  const [draftEnd, setDraftEnd] = useState(end);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [cursor, setCursor] = useState(startOfMonth(start || asOf));
  const [shift, setShift] = useState<"next" | "prev" | null>(null);

  const preview = previewRange(draftStart, draftEnd, anchor, hover);
  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(utcDate(cursor));
  const days = monthCells(cursor);
  const span = preview ? inclusiveDayCount(preview.start, preview.end) : 0;

  function pick(iso: string) {
    if (!anchor) {
      setAnchor(iso);
      setDraftStart(iso);
      setDraftEnd(iso);
      return;
    }
    const nextStart = anchor < iso ? anchor : iso;
    const nextEnd = anchor < iso ? iso : anchor;
    setDraftStart(nextStart);
    setDraftEnd(nextEnd);
    setAnchor(null);
    setHover(null);
  }

  function moveMonth(delta: number) {
    setShift(delta > 0 ? "next" : "prev");
    setCursor((current) => shiftMonth(current, delta));
  }

  return (
    <div className="range-panel w-[292px] px-3 pt-2 pb-3">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <p className="text-[13px] text-white">{preview ? rangeTitle(preview.start, preview.end) : "Select a start"}</p>
        <p className="text-[12px] text-white/35 tabular-nums">
          {span > 1 ? `${span} days` : span === 1 ? "1 day" : ""}
        </p>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <p className="px-1 text-[14px] text-white/80">{monthLabel}</p>
        <div className="flex items-center">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => moveMonth(-1)}
            className="flex size-8 items-center justify-center rounded-full text-white/55 transition-colors duration-150 hover:bg-white/8 hover:text-white"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => moveMonth(1)}
            className="flex size-8 items-center justify-center rounded-full text-white/55 transition-colors duration-150 hover:bg-white/8 hover:text-white"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div
        key={cursor}
        className={cn("mt-2", shift === "next" && "cal-shift-next", shift === "prev" && "cal-shift-prev")}
      >
        <div className="grid grid-cols-7">
          {WEEKDAYS.map((day) => (
            <div key={day} className="flex h-8 items-center justify-center text-[11px] text-white/30">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7" onMouseLeave={() => setHover(null)}>
          {days.map((iso) => {
            const inMonth = iso.slice(0, 7) === cursor.slice(0, 7);
            const isStart = preview ? iso === preview.start : false;
            const isEnd = preview ? iso === preview.end : false;
            const edge = isStart || isEnd;
            const inside = preview ? iso > preview.start && iso < preview.end : false;
            const single = preview?.start === preview?.end;
            const today = iso === asOf;
            const dow = utcDate(iso).getUTCDay();
            return (
              <button
                key={iso}
                type="button"
                aria-label={rangeTitle(iso, iso)}
                aria-pressed={edge}
                onMouseEnter={() => setHover(iso)}
                onClick={() => pick(iso)}
                className="relative flex h-9 items-center justify-center"
              >
                {!single && (inside || edge) ? (
                  <span
                    className={cn(
                      "absolute inset-y-1 bg-[#3b6cff]/22",
                      inside && "inset-x-0",
                      isStart && !isEnd && "left-1/2 right-0",
                      isEnd && !isStart && "left-0 right-1/2",
                      ((inside && dow === 0) || (isEnd && dow === 0)) && "rounded-l-full",
                      ((inside && dow === 6) || (isStart && dow === 6)) && "rounded-r-full",
                    )}
                  />
                ) : null}
                <span
                  className={cn(
                    "relative flex size-8 items-center justify-center rounded-full text-[13px] tabular-nums transition-colors duration-150",
                    inMonth ? "text-white/80" : "text-white/25",
                    today && !edge && "ring-1 ring-white/25",
                    edge && "bg-[#3b6cff] text-white",
                    !edge && inMonth && "hover:bg-white/8 hover:text-white",
                  )}
                >
                  {Number(iso.slice(8, 10))}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between px-1">
        <button
          type="button"
          onClick={() => {
            setAnchor(null);
            setHover(null);
            setDraftStart(asOf);
            setDraftEnd(asOf);
            setCursor(startOfMonth(asOf));
          }}
          className="text-[12px] text-white/40 transition-colors duration-150 hover:text-white"
        >
          Today
        </button>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setAnchor(null);
              setHover(null);
              setDraftStart("");
              setDraftEnd("");
            }}
            className="text-[12px] text-white/40 transition-colors duration-150 hover:text-white"
          >
            Clear
          </button>
          <button
            type="button"
            disabled={!draftStart || !draftEnd}
            onClick={() => onApply(draftStart, draftEnd)}
            className="rounded-full bg-[#3b6cff] px-3.5 py-1.5 text-[12px] text-white transition-colors duration-150 hover:bg-[#4d7cff] disabled:bg-white/10 disabled:text-white/30"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

function rangeTitle(start: string, end: string): string {
  if (start === end) {
    return formatIsoDate(start);
  }
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  if (sameMonth) {
    const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(utcDate(start));
    return `${month} ${Number(start.slice(8, 10))} – ${Number(end.slice(8, 10))}`;
  }
  const short = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  if (sameYear) {
    return `${short.format(utcDate(start))} – ${short.format(utcDate(end))}`;
  }
  return formatPeriodRange(start, end);
}

function previewRange(start: string, end: string, anchor: string | null, hover: string | null) {
  if (anchor && hover) {
    return {
      start: anchor < hover ? anchor : hover,
      end: anchor < hover ? hover : anchor,
    };
  }
  if (!start || !end) {
    return null;
  }
  return start <= end ? { start, end } : { start: end, end: start };
}

function monthCells(monthIso: string): string[] {
  const first = startOfMonth(monthIso);
  const dow = utcDate(first).getUTCDay();
  const gridStart = addCalendarDays(first, -dow);
  return Array.from({ length: 42 }, (_, index) => addCalendarDays(gridStart, index));
}

function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

function shiftMonth(monthIso: string, delta: number): string {
  const date = utcDate(monthIso);
  date.setUTCMonth(date.getUTCMonth() + delta);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

function utcDate(iso: string): Date {
  return new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))));
}
