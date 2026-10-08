export function ConnectionNotice({ title, detail }: { title: string; detail: string }) {
  return (
    <p className="mb-3 text-[12px] text-zinc-500">
      <span className="font-medium text-zinc-400">{title}.</span> {detail}{" "}
      <a href="/dashboard" className="text-[#8ea4ff]">
        Retry
      </a>
    </p>
  );
}
