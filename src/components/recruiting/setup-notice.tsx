import type { ReactNode } from "react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { BusinessError } from "@/lib/recruiting/errors";
import { cn } from "@/lib/utils";

export function SetupNotice({ error }: { error?: unknown }) {
  if (!(error instanceof BusinessError)) {
    return null;
  }
  return (
    <p className="mb-4 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
      {error.message}
    </p>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
      {children}
    </Link>
  );
}

export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant: "default", size: "sm" }))}>
      {children}
    </Link>
  );
}
