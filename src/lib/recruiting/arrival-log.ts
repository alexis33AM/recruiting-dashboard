import { addCalendarDays } from "@/lib/dates";
import { inclusiveDayCount } from "@/lib/analytics/periods";
import type { DailyTrendPoint, DailyTrends, RecruiterPerformanceRow } from "@/lib/analytics/types";
import { recruiterPreviewId } from "@/lib/analytics/roster-preview";
import { RECRUITER_ROSTER } from "@/lib/recruiting/roster";

/** The Proton sheet covers this window and has no per-row date. */
export const ARRIVAL_LOG_START = "2026-10-05";
export const ARRIVAL_LOG_END = "2026-10-14";

/**
 * First names as typed in the sheet, matched to the roster stage name.
 * `ena` and `ema` are different people. Short forms use the only roster match.
 */
const STAGE_BY_FIRST: Record<string, string> = {
  gigi: "Gigi Baker",
  milo: "Milo Jones",
  andrew: "Andrew Francis",
  andre: "Andrew Francis",
  michael: "Michael Reed",
  dylan: "Dylan Drake",
  ena: "Ena Crowe",
  ema: "Ema Ross",
  damon: "Damon Black",
  logan: "Logan Fisher",
  frank: "Frank Adams",
  tommy: "Tommy Martinez",
  zack: "Zack Barron",
  blake: "Blake Hill",
  steve: "Steve Stone",
  trey: "Trey Parker",
  tristan: "Tristan Thompson",
  richard: "Richard Smith",
  riley: "Riley Freeman",
  winston: "Winston Stone",
  john: "John Brown",
  steff: "Sreff Wolf",
  jerry: "Jerry Miller",
  levi: "Levi Taylor",
  millie: "Millie Scavelli",
  adam: "Adam White",
  dave: "Dave Reed",
  sonny: "Sonny Hayes",
  peter: "Peter Cook",
  jessie: "Jessie Smith",
  nolan: "Nolan Smith",
  mason: "Mason Hill",
  jenny: "Jenny McQueen",
  zane: "Zane Smith",
  hugo: "Hugo Jensen",
  rudy: "Rudy Jones",
  phil: "Phill Smith",
  phill: "Phill Smith",
  jason: "Jason Boyd",
  shane: "Shane Hillson",
  cliff: "Cliff Burton",
  sam: "Sam Ford",
  chris: "Chris Redfield",
  victor: "Victor Evans",
  kyle: "Kyle Butler",
  austin: "Austin Smith",
  evelin: "Evelin Adams",
  sarah: "Sarah Hill",
  sara: "Sarah Hill",
  ray: "Ray Stinson",
  lola: "Lola Adams",
  nicholas: "Nicholas Cooper",
  noah: "Noah Davis",
  nathan: "Nathan Hill",
  daniel: "Daniel McHugh",
  freddie: "Freddie White",
  shawn: "Shawn Michaels",
  frankie: "Frankie Smith",
  gabriel: "Gabriela Louis",
  larry: "Larry Davis",
  jackie: "Jackie Accardo",
  tom: "Tom Ford",
  leo: "Leo Hills",
  luca: "Luca Davis",
  abel: "Abel Jones",
  laura: "Laura Jones",
  lana: "Lana Brooks",
  jake: "Jake Lawson",
  betty: "Betty Smith",
  alexis: "Alexis Murphy",
  harry: "Harry White",
  cody: "Cody Cooper",
  zoe: "Zoe Walker",
  bella: "Bella Rose",
  stella: "Stella Collins",
  ethan: "Ethan Reed",
  justin: "Justin Weembly",
  mimi: "Mimi June",
  alicia: "Alicia Adams",
  nancy: "Nancy Jones",
};

type LogRow = {
  driver: string;
  first: string;
  hired: boolean;
};

/** Green is hired. Red and blue are arrivals that were not hired. */
const ARRIVAL_LOG: LogRow[] = [
  { driver: "Edwin White", first: "gigi", hired: false },
  { driver: "Corey Duncan Jr", first: "milo", hired: true },
  { driver: "Jason Anderson", first: "andrew", hired: false },
  { driver: "Byron Harrington", first: "michael", hired: false },
  { driver: "Tony Fears i Juanchella Wilson", first: "dylan", hired: false },
  { driver: "Jest Rieves deonteau", first: "ena", hired: true },
  { driver: "Hawkins Dakeria Lashay", first: "damon", hired: true },
  { driver: "Kenneth Johnson", first: "logan", hired: false },
  { driver: "Ackah Gaddiel Raphael", first: "frank", hired: true },
  { driver: "Andrew Markham", first: "michael", hired: false },
  { driver: "Lunitidal Tulipp Stormysilver", first: "tommy", hired: true },
  { driver: "Ryan Allen", first: "zack", hired: true },
  { driver: "Konscious Hopes", first: "blake", hired: true },
  { driver: "Christopher Mitchell", first: "steve", hired: false },
  { driver: "Elijah Smith", first: "trey", hired: true },
  { driver: "McClure Randall Jean", first: "tristan", hired: false },
  { driver: "Julie Mahoney", first: "richard", hired: true },
  { driver: "James Rodriguez", first: "riley", hired: true },
  { driver: "Frederick Schmitt", first: "winston", hired: false },
  { driver: "Senta Williams", first: "john", hired: true },
  { driver: "Livsey Matthew", first: "steff", hired: true },
  { driver: "Joe Anwari", first: "jerry", hired: true },
  { driver: "Darrion Briggs", first: "ena", hired: false },
  { driver: "Neka Sharp", first: "levi", hired: false },
  { driver: "Aplhonso Reed Warren", first: "millie", hired: false },
  { driver: "Adulali Hakeem Amir", first: "adam", hired: true },
  { driver: "Chatmon Deanthony Daevon", first: "ena", hired: false },
  { driver: "Williams Marcus Allen", first: "dave", hired: true },
  { driver: "Troy Culpepper", first: "sonny", hired: false },
  { driver: "Isaac House", first: "logan", hired: true },
  { driver: "Aryes House", first: "michael", hired: false },
  { driver: "Wilkenson Joseph", first: "tommy", hired: true },
  { driver: "Liel Lawman", first: "peter", hired: false },
  { driver: "Kayloe Middleton", first: "jessie", hired: true },
  { driver: "Watson Lajaun Dontay", first: "nolan", hired: false },
  { driver: "Khadijah Johnson", first: "mason", hired: true },
  { driver: "Joshua Harris", first: "jenny", hired: true },
  { driver: "Bereket Solomon", first: "zane", hired: true },
  { driver: "Randal Creviston", first: "hugo", hired: true },
  { driver: "Mitchell Darion D", first: "hugo", hired: true },
  { driver: "Shirwin Scotland", first: "steff", hired: true },
  { driver: "Dangelo Horne", first: "dylan", hired: false },
  { driver: "Jonathan Smith", first: "rudy", hired: true },
  { driver: "Clinton Williams", first: "john", hired: false },
  { driver: "Jeffery Hunter", first: "phil", hired: true },
  { driver: "ALAIN KABAMBA", first: "jason", hired: true },
  { driver: "Dennis Hamilton", first: "shane", hired: true },
  { driver: "Charles Kate Welch", first: "cliff", hired: false },
  { driver: "Potter Zacchaeus Michael", first: "sam", hired: true },
  { driver: "JAMES WILSON", first: "adam", hired: true },
  { driver: "Correaunta Love", first: "chris", hired: true },
  { driver: "JASHUA REVELO", first: "mason", hired: true },
  { driver: "Douglas Bradyn", first: "chris", hired: false },
  { driver: "ANTHONY ALEXANDER", first: "victor", hired: true },
  { driver: "Owino Allen", first: "mason", hired: false },
  { driver: "IMARI WOODSON", first: "trey", hired: true },
  { driver: "Asly Desruisseaux", first: "austin", hired: false },
  { driver: "DEVON MYLES RAY", first: "kyle", hired: true },
  { driver: "Shannon Riley", first: "chris", hired: true },
  { driver: "Devia Miguel Angel", first: "evelin", hired: true },
  { driver: "Dickey Collins", first: "austin", hired: true },
  { driver: "David Williams", first: "john", hired: true },
  { driver: "Jamar Cox", first: "sarah", hired: true },
  { driver: "Joseph Lamartine", first: "jessie", hired: true },
  { driver: "Shyheim Thompson i Gregory Maxwell", first: "ray", hired: false },
  { driver: "JOSE DELVATY IBANEZ", first: "lola", hired: true },
  { driver: "OSCAR GARZA LUNA", first: "blake", hired: true },
  { driver: "Richardon David Andrew", first: "nicholas", hired: false },
  { driver: "Robinson Daniel", first: "dave", hired: true },
  { driver: "Thomas Phillip James", first: "john", hired: true },
  { driver: "David Poventud", first: "victor", hired: true },
  { driver: "thompson bobby ray", first: "noah", hired: true },
  { driver: "Jyrome Lee Paige", first: "ena", hired: false },
  { driver: "Wasti Sayad", first: "nathan", hired: true },
  { driver: "Sharif Jackson", first: "daniel", hired: false },
  { driver: "BACKFORD RYAN", first: "freddie", hired: false },
  { driver: "Waylan Battles", first: "logan", hired: true },
  { driver: "Samuel Rand", first: "austin", hired: true },
  { driver: "Guillerom Penaflor", first: "shawn", hired: true },
  { driver: "Hawkins Mary Regina", first: "frankie", hired: true },
  { driver: "Terrell Andre Follow", first: "mason", hired: true },
  { driver: "Jackie T Oliver", first: "peter", hired: true },
  { driver: "Goodrich Areann Spring", first: "hugo", hired: true },
  { driver: "Schroeder Alvin Daniel", first: "peter", hired: false },
  { driver: "Quantarius Gerard Carrol", first: "larry", hired: true },
  { driver: "Ali Abdihakim-Abdi said omar", first: "kyle", hired: true },
  { driver: "Knowles John Alexander", first: "tommy", hired: true },
  { driver: "James Jacob Hadley", first: "jackie", hired: false },
  { driver: "Velcin Nodelva", first: "tom", hired: false },
  { driver: "Simpson John Charles", first: "zane", hired: true },
  { driver: "MELVIN KELLEY", first: "shawn", hired: true },
  { driver: "Calvin Maxwell Peake", first: "ray", hired: false },
  { driver: "Cordarius Cook", first: "andre", hired: false },
  { driver: "Ronald Earl Stevenson", first: "jason", hired: true },
  { driver: "LITISHA ROBINSON", first: "adam", hired: false },
  { driver: "NAJJI BROWN", first: "rudy", hired: true },
  { driver: "Hyde Antonio", first: "leo", hired: true },
  { driver: "Horizon X", first: "tommy", hired: false },
  { driver: "Joseph Jehms Gary", first: "freddie", hired: true },
  { driver: "TRE MIMS", first: "luca", hired: true },
  { driver: "ALEXANDRIA VENGAS", first: "sonny", hired: false },
  { driver: "JADARRIUS SANDERS", first: "frankie", hired: true },
  { driver: "Tonyetta Sharie Gary", first: "sam", hired: true },
  { driver: "Kenneth Greene", first: "jessie", hired: true },
  { driver: "Colin Kemp", first: "victor", hired: true },
  { driver: "Douglas James Lamont Gary", first: "nathan", hired: true },
  { driver: "ARTIS HOWARD", first: "abel", hired: true },
  { driver: "Jackson Parris", first: "zack", hired: true },
  { driver: "Faircloth Romey Alan", first: "laura", hired: false },
  { driver: "Riley Bryant Demetrice", first: "logan", hired: false },
  { driver: "Thomas Jervey Leroy", first: "phill", hired: true },
  { driver: "Ritter Agyei Hasani", first: "noah", hired: true },
  { driver: "MYRON SPENCER", first: "lana", hired: true },
  { driver: "Jaquan Stringfield", first: "jake", hired: true },
  { driver: "Jarin Dailey", first: "betty", hired: true },
  { driver: "Jason Meyers", first: "dylan", hired: true },
  { driver: "Eddie Williams", first: "alexis", hired: true },
  { driver: "Joshua Malmberg", first: "freddie", hired: true },
  { driver: "Nicholas Amey", first: "harry", hired: true },
  { driver: "Kalvin Johnson", first: "millie", hired: true },
  { driver: "Lavoris Scales", first: "levi", hired: true },
  { driver: "Patrick Collins", first: "cody", hired: true },
  { driver: "Asimah George Y", first: "zoe", hired: true },
  { driver: "Partee Noarse Shon", first: "victor", hired: true },
  { driver: "Bryant Demetrice Riley", first: "logan", hired: true },
  { driver: "Kevin Brown", first: "dylan", hired: false },
  { driver: "Pierrot Saintil", first: "bella", hired: true },
  { driver: "Chaulin De la cruz nova", first: "sam", hired: true },
  { driver: "De Leon Samuel", first: "dylan", hired: true },
  { driver: "Anthony Allen", first: "cody", hired: true },
  { driver: "Willie Burgess", first: "frankie", hired: false },
  { driver: "Ingram Taylor Heorge", first: "stella", hired: true },
  { driver: "Reginald Smith", first: "jessie", hired: true },
  { driver: "Yazzie Priscilla - Bivins Jimmie", first: "victor", hired: true },
  { driver: "Marcus Alphonso Bradford", first: "ethan", hired: true },
  { driver: "Derrick Grasty", first: "nathan", hired: true },
  { driver: "Glenn Dale Truley", first: "jessie", hired: true },
  { driver: "David Florestal", first: "ema", hired: true },
  { driver: "Mc Kinstry David Howard", first: "john", hired: true },
  { driver: "Nelson Kirk", first: "sam", hired: false },
  { driver: "Simms Vicky Rene", first: "nathan", hired: true },
  { driver: "Anthony Lee Simpson", first: "winston", hired: true },
  { driver: "Christopher Raymezz Amerson", first: "jason", hired: true },
  { driver: "Gonzalez Ramiro", first: "alexis", hired: true },
  { driver: "Antwan Stafford", first: "ethan", hired: true },
  { driver: "Bohte Christopher", first: "richard", hired: true },
  { driver: "Darren Alexander", first: "justin", hired: true },
  { driver: "Harris Lil Ross", first: "laura", hired: true },
  { driver: "Sean Williams Anthony", first: "shawn", hired: true },
  { driver: "Cross Kenneth", first: "mimi", hired: false },
  { driver: "Grant Gregory L", first: "ema", hired: true },
  { driver: "Tyms John David", first: "jason", hired: true },
  { driver: "Watkins Chamar Antoine", first: "freddie", hired: true },
  { driver: "Washington Keyshaun Agenica", first: "abel", hired: true },
  { driver: "BRAYLON STINSON", first: "jason", hired: true },
  { driver: "Grant Gregory L", first: "ema", hired: true },
  { driver: "Tyms John David", first: "jason", hired: true },
  { driver: "Watkins Chamar Antoine", first: "freddie", hired: true },
  { driver: "Washington Keyshaun Agenica", first: "abel", hired: true },
  { driver: "BRAYLON STINSON", first: "jason", hired: false },
  { driver: "Grant Gregory L", first: "ema", hired: true },
  { driver: "James Oneal", first: "lola", hired: true },
  { driver: "Coreena Gosine", first: "mimi", hired: true },
  { driver: "Julian Anthony Spencer", first: "zoe", hired: true },
  { driver: "Scott Freeman", first: "gabriel", hired: true },
  { driver: "Jose Martinez Soria", first: "zane", hired: true },
  { driver: "Emory White", first: "dave", hired: true },
  { driver: "Roshaun Baker Gary", first: "jerry", hired: true },
  { driver: "Octavis Nix Gary", first: "nathan", hired: true },
  { driver: "Alexander Joseph", first: "winston", hired: true },
  { driver: "Saviour Branch", first: "winston", hired: true },
  { driver: "Cyril Brundidge", first: "winston", hired: true },
  { driver: "Bobby Reynolds", first: "sara", hired: true },
  { driver: "DELVIN MASON", first: "phil", hired: false },
  { driver: "LEMONTE MCCAIN", first: "richard", hired: true },
  { driver: "Ja quan Ezel Edward", first: "freddie", hired: true },
  { driver: "David Joseph", first: "mimi", hired: true },
  { driver: "Dennis Harris", first: "nancy", hired: true },
  { driver: "Michael Ferguson", first: "austin", hired: true },
  { driver: "Cann Neal Wayne", first: "cody", hired: true },
  { driver: "Mark Hart", first: "alicia", hired: true },
  { driver: "Derrick Wheeler", first: "zoe", hired: true },
  { driver: "Meiko Cannon", first: "noah", hired: true },
  { driver: "David Yankey", first: "sonny", hired: true },
  { driver: "Roger Brewster", first: "jason", hired: true },
  { driver: "Taquiel Myers", first: "jason", hired: true },
  { driver: "Cornelius Baker", first: "sam", hired: true },
  { driver: "Ronald Banks", first: "andrew", hired: true },
  { driver: "Edward Buchanan", first: "levi", hired: true },
  { driver: "Ellis Shawn", first: "cody", hired: true },
  { driver: "Remy Tamsen T", first: "michael", hired: true },
  { driver: "Joshua Malmberg", first: "freddie", hired: true },
  { driver: "Christopher Bullard", first: "nicholas", hired: false },
  { driver: "Lindeman Andre Wuda", first: "austin", hired: true },
  { driver: "David Moreno", first: "ena", hired: true },
  { driver: "Kirby Jenkins", first: "gigi", hired: true },
  { driver: "White James", first: "richard", hired: true },
];

const ROSTER_BY_STAGE = new Map<string, (typeof RECRUITER_ROSTER)[number]>(
  RECRUITER_ROSTER.map((person) => [person.stageName, person]),
);

export function stageNameForSheetFirst(first: string): string {
  const stageName = STAGE_BY_FIRST[first.trim().toLowerCase()];
  if (!stageName || !ROSTER_BY_STAGE.has(stageName)) {
    throw new Error(`No roster match for sheet recruiter "${first}"`);
  }
  return stageName;
}

export function arrivalLogRows(): readonly LogRow[] {
  return ARRIVAL_LOG;
}

export function rangeContainsArrivalLog(start: string, end: string): boolean {
  return start <= ARRIVAL_LOG_START && end >= ARRIVAL_LOG_END;
}

function emptyPerformance(): RecruiterPerformanceRow[] {
  return RECRUITER_ROSTER.map((person) => ({
    recruiterId: recruiterPreviewId(person.stageName),
    stageName: person.stageName,
    realName: person.realName,
    isActive: true,
    arrivals: 0,
    hired: 0,
    paid: 0,
    drugTestFirstLoadBonuses: 0,
    bonusEarnedUsd: 0,
  }));
}

/**
 * Hires in this window are not 30 days old on Oct 14, and the sheet has no hire
 * date, so paid stays 0.
 */
export type CountedArrival = {
  recruiterId: string;
  arrivedOn: string;
};

function inRange(date: string, start: string, end: string): boolean {
  return date >= start && date <= end;
}

export function performanceForRange(
  start: string,
  end: string,
  arrivals: readonly CountedArrival[] = [],
): RecruiterPerformanceRow[] {
  const rows = emptyPerformance();
  if (rangeContainsArrivalLog(start, end)) {
    const byStage = new Map(rows.map((row) => [row.stageName, row]));
    for (const entry of ARRIVAL_LOG) {
      const row = byStage.get(stageNameForSheetFirst(entry.first));
      if (!row) {
        continue;
      }
      row.arrivals += 1;
      if (entry.hired) {
        row.hired += 1;
      }
    }
  }
  const byId = new Map(rows.map((row) => [row.recruiterId, row]));
  for (const arrival of arrivals) {
    if (!inRange(arrival.arrivedOn, start, end)) continue;
    const row = byId.get(arrival.recruiterId);
    if (!row) continue;
    row.arrivals += 1;
  }
  return rows;
}

function datesFrom(start: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addCalendarDays(start, index));
}

function spread(total: number, days: number): number[] {
  if (days <= 0) {
    return [];
  }
  const base = Math.floor(total / days);
  let remainder = total - base * days;
  return Array.from({ length: days }, () => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return base + extra;
  });
}

function sharesFor(start: string, end: string): Map<string, { arrivals: number; hired: number }> {
  const shares = new Map<string, { arrivals: number; hired: number }>();
  if (!rangeContainsArrivalLog(start, end)) {
    return shares;
  }
  const totals = performanceForRange(start, end).reduce(
    (sum, row) => {
      sum.arrivals += row.arrivals;
      sum.hired += row.hired;
      return sum;
    },
    { arrivals: 0, hired: 0 },
  );
  const days = inclusiveDayCount(ARRIVAL_LOG_START, ARRIVAL_LOG_END);
  const arrivals = spread(totals.arrivals, days);
  const hired = spread(totals.hired, days);
  datesFrom(ARRIVAL_LOG_START, days).forEach((date, index) => {
    shares.set(date, { arrivals: arrivals[index] ?? 0, hired: hired[index] ?? 0 });
  });
  return shares;
}

export function trendsForRange(
  periods: {
    start: string;
    end: string;
    previousStart: string;
    previousEnd: string;
  },
  arrivals: readonly CountedArrival[] = [],
): DailyTrends {
  const currentDays = inclusiveDayCount(periods.start, periods.end);
  const previousDays = inclusiveDayCount(periods.previousStart, periods.previousEnd);
  const length = Math.max(currentDays, previousDays);
  const currentShares = sharesFor(periods.start, periods.end);
  const previousShares = sharesFor(periods.previousStart, periods.previousEnd);
  const points: DailyTrendPoint[] = Array.from({ length }, (_, dayIndex) => {
    const currentDate = dayIndex < currentDays ? addCalendarDays(periods.start, dayIndex) : null;
    const previousDate = dayIndex < previousDays ? addCalendarDays(periods.previousStart, dayIndex) : null;
    const current = currentDate ? currentShares.get(currentDate) : undefined;
    const previous = previousDate ? previousShares.get(previousDate) : undefined;
    return {
      dayIndex,
      currentDate,
      previousDate,
      arrivalsCurrent: current?.arrivals ?? 0,
      arrivalsPrevious: previous?.arrivals ?? 0,
      hiredCurrent: current?.hired ?? 0,
      hiredPrevious: previous?.hired ?? 0,
    };
  });
  for (const arrival of arrivals) {
    const currentPoint = points.find((point) => point.currentDate === arrival.arrivedOn);
    if (currentPoint) currentPoint.arrivalsCurrent += 1;
    const previousPoint = points.find((point) => point.previousDate === arrival.arrivedOn);
    if (previousPoint) previousPoint.arrivalsPrevious += 1;
  }
  return { points };
}
