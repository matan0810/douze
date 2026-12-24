import { COUNTRY_IDS, isCountry } from './countries';
import { isId } from './ids';
import { record } from './json';

/**
 * A group's years (SERVER.md, part 3; DESIGN.md, section 4, "Groups"): for each year its
 * stages, the final and up to two semis, each with its countries and the moment it locks,
 * the same in every group (`official.ts`); the group's own choices; and each member's
 * prediction of each stage, hidden from the others until that moment.
 * One parser per message, used by the site and the Worker alike.
 */

/** The first contest and a far end: the years the site and the server accept. */
export const MIN_YEAR = 1956;
export const MAX_YEAR = 2100;
/** The most countries a stage can have. */
export const MAX_FIELD = 40;
/** The most countries a year can have, in the semis and straight to the final together. */
export const MAX_ENTRANTS = 60;
/** How many countries a semi sends to the final, unless its field is smaller. */
export const QUALIFIERS = 10;
/** The most years the site keeps, and so the most a group plays. */
export const MAX_YEARS = 30;

/** A lock is a moment in milliseconds, between these two (2000 to 2200). */
const EARLIEST = Date.UTC(2000, 0, 1);
const LATEST = Date.UTC(2200, 0, 1);

export const STAGES = ['final', 'semi-1', 'semi-2'] as const;
export type Stage = (typeof STAGES)[number];

export function isStage(value: unknown): value is Stage {
  return STAGES.some((stage) => stage === value);
}

export function isYear(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isInteger(value) && value >= MIN_YEAR && value <= MAX_YEAR
  );
}

/** How many qualify from a semi of this many countries: ten, unless the field is smaller. */
export function qualifierCount(countries: readonly string[]): number {
  return Math.max(0, Math.min(QUALIFIERS, countries.length - 1));
}

/** Distinct catalogue countries, at most `max`, or undefined. */
export function countryList(value: unknown, max: number): string[] | undefined {
  if (!Array.isArray(value) || value.length > max) return undefined;
  const list = value.filter(isCountry);
  return list.length === value.length && new Set(list).size === list.length ? list : undefined;
}

function isLock(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isInteger(value) && value >= EARLIEST && value < LATEST
  );
}

export interface StageSetup {
  countries: string[];
  /** When predictions close and are shown to everyone, in milliseconds. */
  lockAt: number;
  /** The final only: each player names a joker, whose points count double. */
  joker: boolean;
}

export function parseStageSetup(stage: Stage, value: unknown): StageSetup | undefined {
  const json = record(value, ['countries', 'lockAt', 'joker']);
  const countries = countryList(json?.countries, MAX_FIELD);
  if (!json || !countries || countries.length < 2 || !isLock(json.lockAt)) return undefined;
  if (typeof json.joker !== 'boolean' || (json.joker && stage !== 'final')) return undefined;
  return { countries, lockAt: json.lockAt, joker: json.joker };
}

/** The final: an order of its countries, complete or still in progress, and a joker. */
export interface FinalEntry {
  order: string[];
  joker: string | null;
}

/** A semi: the countries expected to qualify, and an eleventh as a reserve. */
export interface SemiEntry {
  picks: string[];
  reserve: string | null;
}

export type Entry = FinalEntry | SemiEntry;

export function isFinalEntry(entry: Entry): entry is FinalEntry {
  return 'order' in entry;
}

/** A member's prediction of a stage, within that stage's countries, or undefined. */
export function parseEntry(
  stage: Stage,
  value: unknown,
  setup: Pick<StageSetup, 'countries' | 'joker'>,
): Entry | undefined {
  const field = new Set(setup.countries);
  const within = (list: string[] | undefined) => list?.every((id) => field.has(id)) && list;
  if (stage === 'final') {
    const json = record(value, ['order', 'joker']);
    const order = within(countryList(json?.order, setup.countries.length));
    const joker = json?.joker ?? null;
    if (
      !json ||
      !order ||
      (joker !== null && !(setup.joker && isCountry(joker) && field.has(joker)))
    )
      return undefined;
    return { order, joker };
  }
  const json = record(value, ['picks', 'reserve']);
  const picks = within(countryList(json?.picks, qualifierCount(setup.countries)));
  const reserve = json?.reserve ?? null;
  if (!json || !picks) return undefined;
  if (reserve !== null && !(isCountry(reserve) && field.has(reserve) && !picks.includes(reserve)))
    return undefined;
  return { picks, reserve };
}

/** Every country there is: what a stored prediction may name, whatever its stage holds now. */
const ANY_FIELD = { countries: [...COUNTRY_IDS], joker: true };

/**
 * A stored prediction, as the stage stands now: when its countries changed after it was made,
 * what still fits stays. Undefined for one that was never a prediction of this stage.
 */
export function fitEntry(
  stage: Stage,
  value: unknown,
  setup: Pick<StageSetup, 'countries' | 'joker'>,
): Entry | undefined {
  const entry = parseEntry(stage, value, ANY_FIELD);
  if (!entry) return undefined;
  const field = new Set(setup.countries);
  if (isFinalEntry(entry)) {
    const joker = setup.joker && entry.joker && field.has(entry.joker) ? entry.joker : null;
    return { order: entry.order.filter((id) => field.has(id)), joker };
  }
  const picks = entry.picks.filter((id) => field.has(id)).slice(0, qualifierCount(setup.countries));
  const reserve =
    entry.reserve && field.has(entry.reserve) && !picks.includes(entry.reserve)
      ? entry.reserve
      : null;
  return { picks, reserve };
}

/** Whether a prediction is finished: every country placed, or every qualifier and a reserve. */
export function isCompleteEntry(entry: Entry, countries: readonly string[]): boolean {
  if (isFinalEntry(entry)) return entry.order.length === countries.length;
  return entry.picks.length === qualifierCount(countries) && entry.reserve !== null;
}

/**
 * The official result of a stage: the final's whole order, or a semi's qualifiers. Only the
 * site's admin sets it, once the stage has closed; it is a fact, not something everyone edits.
 */
export function parseResult(stage: Stage, value: unknown, countries: readonly string[]) {
  const field = new Set(countries);
  const list = countryList(value, countries.length);
  if (!list || !list.every((id) => field.has(id))) return undefined;
  const size = stage === 'final' ? countries.length : qualifierCount(countries);
  return list.length === size ? list : undefined;
}

/** What the admin sends: a result, or null to take it back. */
export function parseSetResult(stage: Stage, value: unknown, countries: readonly string[]) {
  const json = record(value, ['result']);
  if (!json) return undefined;
  if (json.result === null) return { result: null };
  const result = parseResult(stage, json.result, countries);
  return result ? { result } : undefined;
}

/** A year's own details, apart from its stages: the same in every group. */
export interface YearDetails {
  hostCountry: string | null;
  /** The date of the final, YYYY-MM-DD, or null when not known. */
  date: string | null;
  /** The order the final's songs are performed in; may be empty. */
  runningOrder: string[];
}

/** What a group's manager chooses for a year; the rest of it is official. */
export interface YearOptions {
  /** Each player names a joker in the final. */
  joker: boolean;
  /** Whether the semis and the final add up to a season table. */
  season: boolean;
}

export const DEFAULT_YEAR_OPTIONS: Readonly<YearOptions> = { joker: false, season: true };

export function parseYearOptions(value: unknown): YearOptions | undefined {
  const json = record(value, ['joker', 'season']);
  return typeof json?.joker === 'boolean' && typeof json.season === 'boolean'
    ? { joker: json.joker, season: json.season }
    : undefined;
}

/** A year's details as a group has them: the official ones, and its choice of a season. */
export type YearInfo = YearDetails & Pick<YearOptions, 'season'>;

/** A day that exists, as YYYY-MM-DD. */
function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const at = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(at) && new Date(at).toISOString().startsWith(value);
}

export function parseYearDetails(value: unknown): YearDetails | undefined {
  const json = record(value, ['hostCountry', 'date', 'runningOrder']);
  const runningOrder = countryList(json?.runningOrder, MAX_FIELD);
  if (!json || !runningOrder) return undefined;
  if (json.hostCountry !== null && !isCountry(json.hostCountry)) return undefined;
  if (json.date !== null && !isDay(json.date)) return undefined;
  return { hostCountry: json.hostCountry, date: json.date, runningOrder };
}

export function parseYearInfo(value: unknown): YearInfo | undefined {
  const json = record(value, ['hostCountry', 'date', 'season', 'runningOrder']);
  if (!json || typeof json.season !== 'boolean') return undefined;
  const { season, ...rest } = json;
  const details = parseYearDetails(rest);
  return details && { ...details, season };
}

/** Whether a year is over: the final's result is in. From then on nothing about it is chosen. */
export function isYearOver(
  stages: readonly { stage: Stage; result: readonly string[] | null }[],
): boolean {
  return stages.some((s) => s.stage === 'final' && s.result !== null);
}

export interface StageView extends StageSetup {
  stage: Stage;
  /** Whether the lock has passed, by the server's clock. */
  locked: boolean;
  /** The members whose prediction is finished. */
  done: string[];
  /** This member's prediction, and everyone's once the stage is locked. */
  entries: { member: string; entry: Entry }[];
  /** The official result, once it has been entered. */
  result: string[] | null;
}

export interface YearView {
  year: number;
  /** The server's clock when it answered, so a countdown does not trust the phone's. */
  now: number;
  /** The year's details; null for a year the group does not play. */
  info: YearInfo | null;
  stages: StageView[];
}

function parseStageView(value: unknown): StageView | undefined {
  const json = record(value, [
    'stage',
    'countries',
    'lockAt',
    'joker',
    'locked',
    'done',
    'entries',
    'result',
  ]);
  if (!json || !isStage(json.stage) || typeof json.locked !== 'boolean') return undefined;
  const stage = json.stage;
  const setup = parseStageSetup(stage, {
    countries: json.countries,
    lockAt: json.lockAt,
    joker: json.joker,
  });
  if (!setup || !Array.isArray(json.done) || !Array.isArray(json.entries)) return undefined;
  if (json.done.length > MAX_ENTRIES || json.entries.length > MAX_ENTRIES) return undefined;
  const done = json.done.filter(isId);
  const entries = json.entries.flatMap((raw): StageView['entries'] => {
    const item = record(raw, ['member', 'entry']);
    const entry = parseEntry(stage, item?.entry, setup);
    return item && isId(item.member) && entry ? [{ member: item.member, entry }] : [];
  });
  if (done.length !== json.done.length || entries.length !== json.entries.length) return undefined;
  const result = json.result === null ? null : parseResult(stage, json.result, setup.countries);
  if (result === undefined) return undefined;
  return { stage, ...setup, locked: json.locked, done, entries, result };
}

/** As many entries as a group can have members. */
const MAX_ENTRIES = 100;

export function parseYearView(value: unknown): YearView | undefined {
  const json = record(value, ['year', 'now', 'info', 'stages']);
  if (!json || !isYear(json.year) || !isLock(json.now) || !Array.isArray(json.stages))
    return undefined;
  if (json.stages.length > STAGES.length) return undefined;
  const stages = json.stages.map(parseStageView);
  if (!stages.every((s): s is StageView => !!s)) return undefined;
  if (new Set(stages.map((s) => s.stage)).size !== stages.length) return undefined;
  const info = json.info === undefined || json.info === null ? null : parseYearInfo(json.info);
  if (info === undefined) return undefined;
  return { year: json.year, now: json.now, info, stages };
}

/** The years a group plays, newest first. */
export function parseYears(value: unknown): number[] | undefined {
  const years = record(value, ['years'])?.years;
  if (!Array.isArray(years) || years.length > MAX_YEARS) return undefined;
  const list = years.filter(isYear);
  return list.length === years.length ? list : undefined;
}
