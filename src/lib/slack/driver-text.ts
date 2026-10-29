import type { Person } from "@/lib/recruiting/types";

const NAME_TOKEN = /^[A-Za-z][A-Za-z'’.]*$/;
const SUFFIX = /^(Jr|Sr|II|III|IV)\.?$/i;
const LABELED_NAME = /(?:^|\n)\s*(?:driver|name|voza[cč]|vozaci)\s*[:\-]\s*([^\n]+)/i;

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
  const labeled = LABELED_NAME.exec(text);
  const source = labeled?.[1] ?? stripSlackMarkup(text);
  const direct = confidentName(source);
  if (direct) return direct;
  const beforeComma = source.split(",")[0] ?? "";
  if (beforeComma === source) return null;
  return confidentName(beforeComma);
}

export function parseConfirmedDriverName(text: string): DriverName | null {
  return confidentName(text);
}

function confidentName(source: string): DriverName | null {
  const tokens = source.trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 2 || tokens.length > 3) return null;
  if (!tokens.every((token) => NAME_TOKEN.test(token) || SUFFIX.test(token))) return null;
  const suffix = SUFFIX.test(tokens[tokens.length - 1] ?? "");
  const core = suffix ? tokens.slice(0, -1) : tokens;
  if (core.length !== 2) return null;
  const first = core[0];
  const last = core[1];
  if (!first || !last || !NAME_TOKEN.test(first) || !NAME_TOKEN.test(last)) return null;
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
