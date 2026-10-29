import type { Person } from "@/lib/recruiting/types";

const NAME_TOKEN = /^[A-Za-z][A-Za-z'’.]*$/;
const SUFFIX = /^(Jr|Sr|II|III|IV)\.?$/i;
const LABELED_NAME = /(?:^|\n)\s*(?:driver|name|voza[cč]|vozaci)\s*[:\-]\s*([^\n]+)/i;
const LOCATION_CODE = /^[A-Za-z]{2,}-[A-Za-z]{2,}$/;
const STATE = new Set(
  "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(
    " ",
  ),
);

export type DriverName = { first: string; last: string };

export function stripSlackMarkup(text: string): string {
  return text
    .replace(/<@[UW][A-Z0-9]+(?:\|[^>]+)?>/g, " ")
    .replace(/<#[CG][A-Z0-9]+(?:\|[^>]+)?>/g, " ")
    .replace(/<([^|>]+)\|([^>]+)>/g, " $2 ")
    .replace(/<[^>\n]+>/g, " ")
    .replace(/:[a-z0-9_+\-]+:/gi, " ")
    .replace(/[*_~`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseDriverName(text: string): DriverName | null {
  const names = parseDriverNames(text);
  return names?.length === 1 ? (names[0] ?? null) : null;
}

/** Every driver in a channel post. Location after the name is not part of the name. */
export function parseDriverNames(text: string): DriverName[] | null {
  const labeled = LABELED_NAME.exec(text);
  const source = labeled?.[1] ?? stripSlackMarkup(text);
  const parts = source
    .split(/\s*\/\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0 || parts.length > 3) return null;
  const names: DriverName[] = [];
  for (const part of parts) {
    const name = parseChannelPart(part);
    if (!name) return null;
    names.push(name);
  }
  return names;
}

export function parseConfirmedDriverName(text: string): DriverName | null {
  return nameFromTokens(text, { maxCore: 4, requireCapital: false });
}

function parseChannelPart(part: string): DriverName | null {
  const comma = part.indexOf(",");
  if (comma >= 0) return nameFromTokens(part.slice(0, comma), { maxCore: 4, requireCapital: true });
  const stripped = stripTrailingLocation(part);
  if (stripped !== part.trim()) return nameFromTokens(stripped, { maxCore: 4, requireCapital: true });
  return nameFromTokens(part, { maxCore: 2, requireCapital: false });
}

function stripTrailingLocation(text: string): string {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 3) return text.trim();
  const last = tokens[tokens.length - 1] ?? "";
  if (LOCATION_CODE.test(last)) return tokens.slice(0, -1).join(" ");
  if (last.length === 2 && STATE.has(last.toUpperCase())) {
    const rest = tokens.slice(0, -1);
    const withoutCity = rest.length > 2 ? rest.slice(0, -1) : rest;
    if (!withoutCity.every((token) => /^[A-Z]/.test(token))) return text.trim();
    return withoutCity.join(" ");
  }
  return text.trim();
}

function nameFromTokens(
  source: string,
  options: { maxCore: number; requireCapital: boolean },
): DriverName | null {
  const tokens = source.trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 2 || tokens.length > options.maxCore + 1) return null;
  if (!tokens.every((token) => NAME_TOKEN.test(token) || SUFFIX.test(token))) return null;
  const suffix = SUFFIX.test(tokens[tokens.length - 1] ?? "");
  const core = suffix ? tokens.slice(0, -1) : tokens;
  if (core.length < 2 || core.length > options.maxCore) return null;
  if (options.requireCapital && !core.every((token) => /^[A-Z]/.test(token))) return null;
  const first = core[0];
  const last = core.slice(1).join(" ");
  if (!first || !last || !NAME_TOKEN.test(first)) return null;
  if (!last.split(/\s+/).every((token) => NAME_TOKEN.test(token))) return null;
  return { first, last };
}

export function matchDriverPeople(
  people: readonly Person[],
  name: DriverName,
): { status: "unique"; personId: string } | { status: "ambiguous" | "similar"; personIds: string[] } | { status: "none" } {
  const exact = people.filter((person) => sameName(person, name));
  const similar = people.filter((person) => !sameName(person, name) && similarName(person, name));
  if (exact.length === 1 && similar.length === 0) {
    const person = exact[0];
    if (!person) return { status: "none" };
    return { status: "unique", personId: person.id };
  }
  if (exact.length > 1) {
    return { status: "ambiguous", personIds: exact.map((person) => person.id) };
  }
  if (similar.length > 0 || exact.length === 1) {
    return { status: "similar", personIds: [...exact, ...similar].map((person) => person.id) };
  }
  return { status: "none" };
}

export function phoneConflicts(people: readonly Person[], text: string, exceptPersonId: string | null): string[] {
  const phones = extractPhones(text);
  if (phones.length === 0) return [];
  const conflicts: string[] = [];
  for (const person of people) {
    const digits = digitsOf(person.phone);
    if (digits.length < 10) continue;
    if (!phones.includes(digits)) continue;
    if (person.id === exceptPersonId) continue;
    conflicts.push(person.id);
  }
  return conflicts;
}

function extractPhones(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(/\+?\d[\d\s().-]{8,}\d/g)) {
    const digits = digitsOf(match[0] ?? "");
    if (digits.length >= 10) found.add(digits);
  }
  return [...found];
}

function digitsOf(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

function fold(value: string): string {
  return value.trim().toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ");
}

function sameName(person: Person, name: DriverName): boolean {
  return fold(person.first_name) === fold(name.first) && fold(person.last_name) === fold(name.last);
}

function similarName(person: Person, name: DriverName): boolean {
  const first = fold(person.first_name);
  const last = fold(person.last_name);
  const targetFirst = fold(name.first);
  const targetLast = fold(name.last);
  if (last === targetLast && sharesPrefix(first, targetFirst)) return true;
  if (first === targetFirst && sharesPrefix(last, targetLast)) return true;
  return levenshtein(first + last, targetFirst + targetLast) <= 2;
}

function sharesPrefix(left: string, right: string): boolean {
  if (left === right || left.length < 3 || right.length < 3) return false;
  return left.startsWith(right) || right.startsWith(left);
}

function levenshtein(left: string, right: string): number {
  if (Math.abs(left.length - right.length) > 2) return 3;
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let previous = row[0] ?? 0;
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const current = row[j] ?? 0;
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      row[j] = Math.min(current + 1, (row[j - 1] ?? 0) + 1, previous + cost);
      previous = current;
    }
  }
  return row[right.length] ?? 3;
}
