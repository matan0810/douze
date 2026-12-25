import { record } from './json';

/**
 * A failure of the site on someone's device, as it is told to the server and shown to the
 * admin (DESIGN.md, section 4, "The site's admin"). Only what it takes to fix it: never who, on
 * what device, nor the error's own words, which may hold something a person wrote.
 */

/** The site's screens (`src/domain/routes.ts`); a year's final by its view. */
export const SCREENS = [
  'home',
  'table',
  'stats',
  'semi-1',
  'semi-2',
  'season',
  'reveal',
  'plan',
  'player',
  'history',
  'groups',
  'mine',
  'group',
  'groupYear',
  'admin',
  'adminYear',
  'rehearsal',
  'join',
  'signedIn',
  'settings',
  'guide',
  'about',
] as const;
export type Screen = (typeof SCREENS)[number];

/** The kinds a browser names; any other is told as plain `Error`. */
export const KINDS = [
  'Error',
  'TypeError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'URIError',
  'AbortError',
  'DataCloneError',
  'InvalidStateError',
  'NotAllowedError',
  'NotFoundError',
  'NotSupportedError',
  'QuotaExceededError',
  'SecurityError',
  'TimeoutError',
] as const;
export type Kind = (typeof KINDS)[number];

/** Reports from one internet address in an hour. */
export const REPORTS_PER_HOUR = 20;
/** Different failures kept at once: past this only those already known are counted. */
export const DEVICE_ERRORS_KEPT = 500;

export interface DeviceError {
  version: string;
  screen: Screen;
  kind: Kind;
  /** Line and column in the published script, as `line:column`. */
  place: string;
}

export function parseDeviceError(value: unknown): DeviceError | undefined {
  const json = record(value, ['version', 'screen', 'kind', 'place']);
  const screen = SCREENS.find((known) => known === json?.screen);
  const kind = KINDS.find((known) => known === json?.kind);
  if (!json || !screen || !kind) return undefined;
  const { version, place } = json;
  return typeof version === 'string' &&
    /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version) &&
    typeof place === 'string' &&
    /^\d{1,6}:\d{1,8}$/.test(place)
    ? { version, screen, kind, place }
    : undefined;
}
