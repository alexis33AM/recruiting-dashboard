export function DashboardSkeleton() {
  return (
    <div className="rounded-[28px] bg-[#121624] px-8 py-6">
      <div className="flex justify-between">
        <div className="h-4 w-20 bg-white/8" />
        <div className="h-5 w-28 bg-white/8" />
        <div className="h-4 w-24 bg-white/8" />
      </div>
      <div className="mt-10 h-8 w-56 bg-white/8" />
      <div className="-mx-4 mt-8 h-[76px] bg-[#3b6cff]" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-[72px] rounded-[18px] bg-[#1a1f2e]" />
        ))}
      </div>
      <div className="-mx-8 mt-8 border-t border-white/8 px-8 pt-6">
        <div className="h-6 w-52 bg-white/8" />
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <div className="h-[168px] bg-white/6" />
          <div className="h-[168px] bg-white/6" />
        </div>
      </div>
    </div>
  );
}
