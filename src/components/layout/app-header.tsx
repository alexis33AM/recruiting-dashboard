"use client";

import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { AppSidebar } from "@/components/layout/app-sidebar";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { getNavItem } from "@/lib/navigation";

export function AppHeader() {
  const pathname = usePathname();
  const current = getNavItem(pathname);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="flex h-11 shrink-0 items-center gap-3 bg-transparent px-4">
      <button
        type="button"
        className="inline-flex size-8 items-center justify-center text-zinc-200 md:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation"
      >
        <Menu className="size-4" />
      </button>
      {mobileOpen ? (
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-56 bg-[#10141e] p-0" showCloseButton={false}>
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <AppSidebar pathname={pathname} onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>
      ) : null}
      <p className="text-[13px] text-zinc-400">{current?.label ?? "Recruiting"}</p>
    </header>
  );
}
