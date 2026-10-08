import { Inbox } from "lucide-react";

import { cn } from "@/lib/utils";

type EmptyStateProps = {
  title: string;
  description: string;
  className?: string;
};

export function EmptyState({ title, description, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-2 rounded-lg border border-dashed border-border bg-card px-5 py-8",
        className,
      )}
    >
      <div className="flex size-8 items-center justify-center rounded-md border border-border bg-muted/60 text-muted-foreground">
        <Inbox className="size-4" />
      </div>
      <h2 className="text-sm font-medium text-foreground">{title}</h2>
      <p className="max-w-lg text-sm leading-6 text-muted-foreground">
        {description}
      </p>
    </div>
  );
}
