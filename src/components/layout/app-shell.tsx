"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const dashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");

  return (
    <div className="flex min-h-full bg-[#0b0e16]" suppressHydrationWarning>
      {dashboard ? null : (
        <aside className="hidden w-44 shrink-0 border-r border-white/10 bg-[#10141e] md:block">
          <div className="sticky top-0 h-svh">
            <AppSidebar pathname={pathname} />
          </div>
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col" suppressHydrationWarning>
        {dashboard ? null : <AppHeader />}
        <main className={dashboard ? "chart-canvas w-full flex-1 px-4 py-6 sm:px-8 lg:px-12" : "w-full flex-1 px-4 py-5 sm:px-6"}>
          {children}
        </main>
      </div>
    </div>
  );
}
