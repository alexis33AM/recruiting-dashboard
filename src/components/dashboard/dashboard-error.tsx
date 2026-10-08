import Link from "next/link";

export function DashboardError({ message }: { message: string }) {
  return (
    <div className="border border-border px-4 py-8">
      <p className="text-sm text-foreground">{message}</p>
      <Link href="/dashboard" className="mt-3 inline-block text-[13px] text-brand hover:underline">
        Retry
      </Link>
    </div>
  );
}
