import { isCountry } from './countries';
import { parseDeviceError, type DeviceError } from './deviceErrors';
import { isId } from './ids';
import { record } from './json';
import { cleanName } from './names';
import { parseUseSums, type UseSums } from './usage';
import { isStage, isYear, type Stage } from './years';

/**
 * What the site's admin says to everyone at once, and what the admin sees of the site as a
 * whole (issue #10; DESIGN.md, section 4, "The site's admin"). The same checks run on both ends.
 */

/** One line on a phone, or two: a message is read at a glance. */
export const MESSAGE_MAX = 120;
/** A message says something about now: it ends within this long. */
export const MESSAGE_DAYS = 60;
/** A song the admin never moved on from stops leading the phones after this long. */
export const SONG_MS = 60 * 60 * 1000;

export interface SiteMessage {
  he: string;
  /** In English too, or null: then everyone reads the Hebrew one. */
  en: string | null;
  until: number;
}

/** The song being performed in a year's final. */
export interface OnStage {
  year: number;
  country: string;
}

/** What everyone is sent, signed in or not. */
export interface SiteNews {
  message: SiteMessage | null;
  song: OnStage | null;
}

const line = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length <= MESSAGE_MAX * 2
    ? cleanName(value, MESSAGE_MAX)
    : undefined;

const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

export function parseMessage(value: unknown): SiteMessage | undefined {
  const json = record(value, ['he', 'en', 'until']);
  const he = line(json?.he);
  const en = json?.en === null ? '' : line(json?.en);
  if (!json || !he || en === undefined || !isTime(json.until)) return undefined;
  return { he, en: en || null, until: json.until };
}

export function parseOnStage(value: unknown): OnStage | undefined {
  const json = record(value, ['year', 'country']);
  return json && isYear(json.year) && isCountry(json.country)
    ? { year: json.year, country: json.country }
    : undefined;
}

export function parseNews(value: unknown): SiteNews | undefined {
  const json = record(value, ['message', 'song']);
  if (!json) return undefined;
  const message = json.message === null ? null : parseMessage(json.message);
  const song = json.song === null ? null : parseOnStage(json.song);
  return message === undefined || song === undefined ? undefined : { message, song };
}

/** What the admin can stop for a while, if something goes wrong. */
export const BRAKES = ['groups', 'signIn'] as const;
export type Brake = (typeof BRAKES)[number];

export function parseBrake(value: unknown): { what: Brake; paused: boolean } | undefined {
  const json = record(value, ['what', 'paused']);
  const what = BRAKES.find((known) => known === json?.what);
  return json && what && typeof json.paused === 'boolean'
    ? { what, paused: json.paused }
    : undefined;
}

/** An account's code, as `GET /me` tells it to its person. */
export function isAccountCode(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}$/.test(value);
}

/** A group handed to one of its members, who is named by their account's code alone. */
export function parseHandover(value: unknown): { group: string; code: string } | undefined {
  const json = record(value, ['group', 'code']);
  return json && isId(json.group) && isAccountCode(json.code)
    ? { group: json.group, code: json.code }
    : undefined;
}

/** A failure of the server: the address's shape and the kind of error, never who met it. */
export interface ServerError {
  path: string;
  kind: string;
  count: number;
  lastAt: number;
}
/** A failure of the site on people's devices, and how often. */
export type CountedDeviceError = DeviceError & Pick<ServerError, 'count' | 'lastAt'>;
export const ERRORS_SHOWN = 20;
/** Failures not seen for this long are deleted. */
export const ERROR_DAYS = 365;

export interface Overview {
  news: SiteNews;
  paused: Record<Brake, boolean>;
  groups: number;
  accounts: number;
  /** The newest published year: the groups that predicted in it, and finished predictions. */
  year: { year: number; groups: number; finished: { stage: Stage; n: number }[] } | null;
  /** Devices that opened the site; null from a server that does not count yet. */
  uses: UseSums | null;
  /** The database's size; null where the server cannot tell. */
  bytes: number | null;
  /** What the server runs, and since when; null for one that was not deployed. */
  version: string | null;
  deployedAt: number | null;
  errors: ServerError[];
  deviceErrors: CountedDeviceError[];
}

function parseYear(value: unknown): Overview['year'] | undefined {
  if (value === null) return null;
  const json = record(value, ['year', 'groups', 'finished']);
  if (!json || !isYear(json.year) || !isCount(json.groups) || !Array.isArray(json.finished))
    return undefined;
  const finished = json.finished.flatMap((raw) => {
    const item = record(raw, ['stage', 'n']);
    return item && isStage(item.stage) && isCount(item.n) ? [{ stage: item.stage, n: item.n }] : [];
  });
  return finished.length === json.finished.length
    ? { year: json.year, groups: json.groups, finished }
    : undefined;
}

function parseErrors(value: unknown): ServerError[] | undefined {
  if (!Array.isArray(value) || value.length > ERRORS_SHOWN) return undefined;
  const errors = value.flatMap((raw): ServerError[] => {
    const e = record(raw, ['path', 'kind', 'count', 'lastAt']);
    return e &&
      typeof e.path === 'string' &&
      typeof e.kind === 'string' &&
      isCount(e.count) &&
      isTime(e.lastAt)
      ? [{ path: e.path, kind: e.kind, count: e.count, lastAt: e.lastAt }]
      : [];
  });
  return errors.length === value.length ? errors : undefined;
}

/** One that this version does not know (a newer server's) is left out, not a broken page. */
function parseDeviceErrors(value: unknown): CountedDeviceError[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, ERRORS_SHOWN).flatMap((raw): CountedDeviceError[] => {
    const json = record(raw, ['version', 'screen', 'kind', 'place', 'count', 'lastAt']);
    if (!json) return [];
    const { count, lastAt, ...rest } = json;
    const failure = parseDeviceError(rest);
    return failure && isCount(count) && isTime(lastAt) ? [{ ...failure, count, lastAt }] : [];
  });
}

export function parseOverview(value: unknown): Overview | undefined {
  const json = record(value, [
    'news',
    'paused',
    'groups',
    'accounts',
    'year',
    'uses',
    'bytes',
    'version',
    'deployedAt',
    'errors',
    'deviceErrors',
  ]);
  const news = parseNews(json?.news);
  const paused = record(json?.paused, BRAKES);
  const year = parseYear(json?.year);
  const errors = parseErrors(json?.errors);
  if (
    !json ||
    !news ||
    typeof paused?.groups !== 'boolean' ||
    typeof paused.signIn !== 'boolean' ||
    !isCount(json.groups) ||
    !isCount(json.accounts) ||
    year === undefined ||
    !errors
  )
    return undefined;
  return {
    news,
    paused: { groups: paused.groups, signIn: paused.signIn },
    groups: json.groups,
    accounts: json.accounts,
    year,
    uses: parseUseSums(json.uses) ?? null,
    bytes: isCount(json.bytes) ? json.bytes : null,
    version:
      typeof json.version === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(json.version)
        ? json.version
        : null,
    deployedAt: isTime(json.deployedAt) ? json.deployedAt : null,
    errors,
    deviceErrors: parseDeviceErrors(json.deviceErrors),
  };
}
