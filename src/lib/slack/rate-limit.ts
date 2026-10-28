const hits = new Map<string, number[]>();

export function allowSlackRequest(key: string, nowMs: number, limit = 120, windowMs = 10_000): boolean {
  const recent = (hits.get(key) ?? []).filter((stamp) => nowMs - stamp < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(nowMs);
  hits.set(key, recent);
  return true;
}

export function resetSlackRateLimitForTests() {
  hits.clear();
}
