"use client";

import type { ReactNode } from "react";

import type { AnalyticsPeriodPreset } from "@/lib/analytics/periods";

import { PeriodSelector } from "@/components/dashboard/period-selector";

export function DashboardHeader({
  preset,
  asOf,
  start,
  end,
  search,
}: {
  preset: AnalyticsPeriodPreset;
  asOf: string;
  start: string;
  end: string;
  search?: ReactNode;
}) {
  return (
    <header className="px-5 pt-5 pb-4 sm:px-8">
      <div className="flex items-center justify-between gap-6">
        <h1 className="text-[28px] leading-none font-semibold tracking-tight text-white">THE STANDINGS</h1>
        {search}
      </div>
      <div className="mt-2">
        <PeriodSelector preset={preset} asOf={asOf} start={start} end={end} align="start" />
      </div>
    </header>
  );
}
