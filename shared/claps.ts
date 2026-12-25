import { LIMITS } from './config';
import { isId } from './ids';
import { isJson, record } from './json';

/**
 * Applause for the people on the stage at the end of a ceremony, from everyone in the group
 * together (DESIGN.md, section 4, "The reveal"). The same checks run on both ends.
 */

/** Taps are sent together: at most this many at once. */
export const CLAPS_AT_ONCE = 20;
/** Past this the count stands still: a cheer, not a contest of tapping. */
export const CLAPS_MAX = 9999;
/** Applause is over, and forgotten, this long after its last clap. */
export const CLAPS_MS = 10 * 60 * 1000;

/** How much each member got; whoever got none is not in it. */
export type Claps = ReadonlyMap<string, number>;

export interface Applause {
  /** People level on a place stand on the stage together, and are clapped together. */
  to: string[];
  n: number;
}

const isCount = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max;

export function parseApplause(value: unknown): Applause | undefined {
  const json = record(value, ['to', 'n']);
  if (!json || !Array.isArray(json.to) || !isCount(json.n, CLAPS_AT_ONCE)) return undefined;
  const to = json.to.filter(isId);
  const sound =
    to.length === json.to.length &&
    to.length > 0 &&
    to.length <= LIMITS.membersPerGroup &&
    new Set(to).size === to.length;
  return sound ? { to, n: json.n } : undefined;
}

export function parseClaps(value: unknown): Claps | undefined {
  const json = record(value, ['claps']);
  if (!isJson(json?.claps)) return undefined;
  const claps = new Map<string, number>();
  for (const [member, n] of Object.entries(json.claps)) {
    if (!isId(member) || !isCount(n, CLAPS_MAX)) return undefined;
    claps.set(member, n);
  }
  return claps;
}
