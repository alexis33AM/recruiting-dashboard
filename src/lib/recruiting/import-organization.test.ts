import { describe, expect, it } from "vitest";

import { parseOrganization } from "@/lib/recruiting/import-organization";

const SAMPLE = `
Niš
Manager: Aleksa
Team Leader: Greg Stone
- Cody
- Phill
Belgrade
Manager: Ross Hall
Team Leader: Damon Black
- Zane Smith
- Steve Stone
`;

describe("organization import", () => {
  it("parses offices, managers, team leaders, and recruiters", () => {
    const parsed = parseOrganization(`${SAMPLE}\nManager: Stacy\nTeam Leader: Diego\n- Gary Reed`);
    expect(parsed.errors).toEqual([]);
    expect(parsed.recruiters).toBe(5);
    expect(parsed.teamLeaders).toBe(3);
    expect(parsed.managers).toBe(3);
  });

  it("rejects a recruiter placed above a team leader", () => {
    const parsed = parseOrganization("Belgrade\nManager: Ross Hall\n- Zane Smith");
    expect(parsed.errors.length).toBeGreaterThan(0);
    expect(parsed.hierarchy).toBeNull();
  });
});
