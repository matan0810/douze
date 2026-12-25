import { record } from './json';

/**
 * What the site counts of its use: how many devices opened it on a day, and how many of them
 * signed in. A device tells each thing once a day and nothing that says which device it is, so
 * the server holds sums alone. The same checks run on both ends.
 */
export const USES = ['visit', 'account'] as const;
export type Use = (typeof USES)[number];
export const isUse = (value: unknown): value is Use => USES.some((use) => use === value);

/** The day a use belongs to, the same on the device and on the server. */
export const dayOfUse = (now: number): string => new Date(now).toISOString().slice(0, 10);

/**
 * Calls from one internet address an hour (a home shares one), and from everyone a day, which
 * keeps the free plan's daily writes for the predictions.
 */
export const USES_PER_HOUR = 300;
export const USES_PER_DAY = 10_000;
/** A day's sums are kept this long, so an evening can be set beside last year's. */
export const USE_KEEP_DAYS = 400;

/** The things a request counts, each once, or undefined for anything else. */
export function parseUses(value: unknown): Use[] | undefined {
  const uses = record(value, ['uses'])?.uses;
  if (!Array.isArray(uses) || !uses.length || uses.length > USES.length) return undefined;
  return uses.every(isUse) ? [...new Set(uses)] : undefined;
}

/** The sums the admin sees: devices, each once a day, over the last days. */
export type UseSums = Record<Use, { week: number; month: number }>;
export const WEEK_DAYS = 7;
export const MONTH_DAYS = 30;

export const noUses = (): UseSums => ({
  visit: { week: 0, month: 0 },
  account: { week: 0, month: 0 },
});

const isSum = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0;

/** The sums as the server tells them; undefined for a server that does not count yet. */
export function parseUseSums(value: unknown): UseSums | undefined {
  const json = record(value, USES);
  const sums = noUses();
  for (const use of USES) {
    const one = record(json?.[use], ['week', 'month']);
    if (!one || !isSum(one.week) || !isSum(one.month)) return undefined;
    sums[use] = { week: one.week, month: one.month };
  }
  return sums;
}
