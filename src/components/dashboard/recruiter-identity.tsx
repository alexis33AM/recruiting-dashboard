export function RecruiterIdentity({ name }: { name: string }) {
  return (
    <div className="min-w-0 leading-tight">
      <p className="truncate text-[13px] font-medium tracking-[0.08em] text-foreground uppercase">{name}</p>
      <p className="truncate text-[11px] text-muted-foreground">{name}</p>
    </div>
  );
}
