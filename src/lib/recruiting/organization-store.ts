import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { DEFAULT_HIERARCHY, flattenHierarchy, type FlatHierarchy, type Hierarchy } from "@/lib/recruiting/hierarchy";

const FILE = path.join(process.cwd(), "data", "organization.json");

export function readStoredHierarchy(): Hierarchy | null {
  try {
    const raw = readFileSync(FILE, "utf8");
    const parsed = JSON.parse(raw) as Hierarchy;
    if (!parsed || !Array.isArray(parsed.offices)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredHierarchy(hierarchy: Hierarchy): void {
  mkdirSync(path.dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(hierarchy, null, 2));
}

export function activeHierarchy(): FlatHierarchy {
  return flattenHierarchy(readStoredHierarchy() ?? DEFAULT_HIERARCHY);
}
