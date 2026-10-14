"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft } from "lucide-react";

import type { AnalyticsPeriodPreset } from "@/lib/analytics/periods";
import { PERIOD_PRESET_LABELS, formatPeriodRange } from "@/lib/analytics/format";
import { RangeCalendar } from "@/components/dashboard/range-calendar";
import { cn } from "@/lib/utils";

const PRESETS: AnalyticsPeriodPreset[] = [
  "today",
  "yesterday",
  "this_week",
  "last_week",
  "this_month",
  "last_month",
  "custom",
];

export function PeriodSelector({
  preset,
  asOf,
  start,
  end,
  align = "end",
}: {
  preset: AnalyticsPeriodPreset;
  asOf: string;
  start?: string;
  end?: string;
  align?: "start" | "end";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  function hrefFor(next: AnalyticsPeriodPreset, range?: { start: string; end: string }) {
    const params = new URLSearchParams();
    params.set("preset", next);
    params.set("asOf", asOf);
    if (next === "custom") {
      params.set("start", range?.start ?? start ?? asOf);
      params.set("end", range?.end ?? end ?? asOf);
    }
    return `${pathname}?${params.toString()}`;
  }

  function placeMenu() {
    const button = buttonRef.current;
    if (!button) {
      return;
    }
    const rect = button.getBoundingClientRect();
    const width = rangeOpen ? 304 : 196;
    const left = align === "end" ? Math.max(8, rect.right - width) : Math.min(rect.left, window.innerWidth - width - 8);
    setMenuPos({
      top: rect.bottom + 8,
      left,
    });
  }

  useLayoutEffect(() => {
    if (!open) {
      return;
    }
    placeMenu();
  }, [open, rangeOpen, align]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onPointer(event: MouseEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) {
        return;
      }
      const menu = document.getElementById("period-selector-menu");
      if (menu?.contains(target)) {
        return;
      }
      setOpen(false);
      setRangeOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }
      if (rangeOpen && preset !== "custom") {
        setRangeOpen(false);
        return;
      }
      setOpen(false);
      setRangeOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", placeMenu);
    window.addEventListener("scroll", placeMenu, true);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", placeMenu);
      window.removeEventListener("scroll", placeMenu, true);
    };
  }, [open, rangeOpen, preset]);

  const currentLabel =
    preset === "custom" && start && end ? formatPeriodRange(start, end) : PERIOD_PRESET_LABELS[preset];

  const menu =
    open && menuPos && typeof document !== "undefined"
      ? createPortal(
          <div
            id="period-selector-menu"
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-[80] rounded-2xl border border-white/10 bg-[#1a1f2e] shadow-[0_16px_40px_rgb(0,0,0,0.55)]"
          >
            {rangeOpen ? (
              <div>
                <button
                  type="button"
                  onClick={() => setRangeOpen(false)}
                  className="flex w-full items-center gap-1 px-4 pt-3 pb-1 text-left text-[12px] text-white/40 transition-colors duration-150 hover:text-white"
                >
                  <ChevronLeft className="size-3.5" />
                  Periods
                </button>
                <RangeCalendar
                  key={`${start ?? asOf}-${end ?? asOf}`}
                  start={start ?? asOf}
                  end={end ?? asOf}
                  asOf={asOf}
                  onApply={(nextStart, nextEnd) => {
                    const orderedStart = nextStart <= nextEnd ? nextStart : nextEnd;
                    const orderedEnd = nextStart <= nextEnd ? nextEnd : nextStart;
                    setOpen(false);
                    setRangeOpen(false);
                    router.push(hrefFor("custom", { start: orderedStart, end: orderedEnd }));
                  }}
                />
              </div>
            ) : (
              <ul role="listbox" className="min-w-[196px] py-1">
                {PRESETS.map((item) => {
                  const selected = preset === item;
                  return (
                    <li key={item}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          if (item === "custom") {
                            setRangeOpen(true);
                            return;
                          }
                          setOpen(false);
                          router.push(hrefFor(item));
                        }}
                        className={cn(
                          "flex w-full px-3.5 py-2 text-left text-[13px] transition-colors duration-150 ease-out motion-reduce:transition-none",
                          selected ? "bg-[#1e3fae] text-white" : "text-white/75 hover:bg-[#1e3fae] hover:text-white",
                        )}
                      >
                        {PERIOD_PRESET_LABELS[item]}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={rootRef} className={cn("relative flex flex-col gap-2", align === "end" ? "items-end" : "items-start")}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() =>
          setOpen((value) => {
            if (value) {
              setRangeOpen(false);
              return false;
            }
            setRangeOpen(preset === "custom");
            return true;
          })
        }
        className="inline-flex items-center gap-1 text-[12px] text-white/40 outline-none transition-colors duration-150 ease-out hover:text-white/75 motion-reduce:transition-none"
      >
        {currentLabel}
        <ChevronDown className={cn("size-3.5 opacity-70 transition-transform", open && "rotate-180")} />
      </button>
      {menu}
    </div>
  );
}
