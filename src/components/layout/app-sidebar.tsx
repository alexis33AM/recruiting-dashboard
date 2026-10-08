"use client";

import Link from "next/link";

import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "@/lib/navigation";

type AppSidebarProps = {
  pathname: string;
  onNavigate?: () => void;
};

export function AppSidebar({ pathname, onNavigate }: AppSidebarProps) {
  return (
    <div className="flex h-full flex-col bg-[#10141e] text-zinc-300">
      <div className="flex h-12 items-center px-4">
        <Link href="/dashboard" onClick={onNavigate} className="text-[15px] font-semibold tracking-tight text-white">
          recruiting
        </Link>
      </div>
      <nav className="flex flex-1 flex-col gap-1 px-2 py-2">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "rounded-md px-3 py-2 text-[13px]",
                active ? "bg-white/8 font-medium text-white" : "text-zinc-500 hover:text-white",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
