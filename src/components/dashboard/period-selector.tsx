"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";

import type { AnalyticsPeriodPreset } from "@/lib/analytics/periods";
import { PERIOD_PRESET_LABELS, formatPeriodRange } from "@/lib/analytics/format";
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
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  function hrefFor(next: AnalyticsPeriodPreset) {
    const params = new URLSearchParams();
    params.set("preset", next);
    params.set("asOf", asOf);
    if (next === "custom") {
      params.set("start", start ?? asOf);
      params.set("end", end ?? asOf);
    }
    return `${pathname}?${params.toString()}`;
  }

  function placeMenu() {
    const button = buttonRef.current;
    if (!button) {
      return;
    }
    const rect = button.getBoundingClientRect();
    const width = 196;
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
  }, [open]);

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
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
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
  }, [open]);

  const currentLabel =
    preset === "custom" && start && end ? formatPeriodRange(start, end) : PERIOD_PRESET_LABELS[preset];

  const menu =
    open && menuPos && typeof document !== "undefined"
      ? createPortal(
          <ul
            id="period-selector-menu"
            role="listbox"
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-[80] min-w-[196px] rounded-xl border border-white/10 bg-[#1a1f2e] py-1 shadow-[0_16px_40px_rgb(0,0,0,0.55)]"
          >
            {PRESETS.map((item) => {
              const selected = preset === item;
              return (
                <li key={item}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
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
          </ul>,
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
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1 text-[12px] text-white/40 outline-none transition-colors duration-150 ease-out hover:text-white/75 motion-reduce:transition-none"
      >
        {currentLabel}
        <ChevronDown className={cn("size-3.5 opacity-70 transition-transform", open && "rotate-180")} />
      </button>
      {menu}
      {preset === "custom" ? (
        <form className="flex flex-wrap items-center gap-2" action={pathname} method="get">
          <input type="hidden" name="preset" value="custom" />
          <input type="hidden" name="asOf" value={asOf} />
          <input
            type="date"
            name="start"
            defaultValue={start ?? asOf}
            required
            className="h-7 border-b border-white/20 bg-transparent font-mono text-[12px] text-white outline-none"
          />
          <span className="text-[12px] text-white/40">to</span>
          <input
            type="date"
            name="end"
            defaultValue={end ?? asOf}
            required
            className="h-7 border-b border-white/20 bg-transparent font-mono text-[12px] text-white outline-none"
          />
          <button type="submit" className="text-[12px] text-[#8ea4ff]">
            Apply
          </button>
        </form>
      ) : null}
    </div>
  );
}
