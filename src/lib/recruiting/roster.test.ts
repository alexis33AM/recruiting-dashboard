import { describe, expect, it } from "vitest";

import { RECRUITER_ROSTER } from "@/lib/recruiting/roster";

describe("recruiter roster", () => {
  it("has a unique stage name for every recruiter", () => {
    expect(RECRUITER_ROSTER).toHaveLength(111);
    const stages = RECRUITER_ROSTER.map((row) => row.stageName);
    expect(new Set(stages).size).toBe(111);
    const reals = RECRUITER_ROSTER.map((row) => row.realName);
    expect(reals.every((name) => name.length > 0)).toBe(true);
    expect(new Set(reals).size).toBe(reals.length);
  });

  it("keeps similar legal names as separate people and preserves diacritics", () => {
    const reals = RECRUITER_ROSTER.map((row) => row.realName);
    expect(reals.filter((name) => name.startsWith("Aleksa") || name.startsWith("Aleksandar"))).toHaveLength(12);
    expect(reals.filter((name) => name.startsWith("Luka"))).toHaveLength(5);
    expect(reals.filter((name) => name.startsWith("Vuk"))).toHaveLength(5);
    expect(reals.filter((name) => name.startsWith("Jelena"))).toHaveLength(2);
    expect(reals).toContain("Uroš Mitrović");
    expect(reals).toContain("Mia Barberić");
    expect(reals).toContain("Dušan Durman");
    expect(reals).toContain("Dusan Radenkovic");
  });
});
