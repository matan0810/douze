import { isJson } from '../../shared/json';
import { dayOfUse, isUse, type Use } from '../../shared/usage';

/** What this device already counted today. */
export interface Counted {
  day: string;
  uses: Use[];
}

/** The saved list, or an empty one when it is another day's or does not read. */
export function countedToday(saved: unknown, now: number): Counted {
  const day = dayOfUse(now);
  const uses = isJson(saved) && saved.day === day && Array.isArray(saved.uses) ? saved.uses : [];
  return { day, uses: uses.filter(isUse) };
}

/** Whether the browser asks sites not to follow its user: then nothing is counted. */
export const asksNotToCount = (browser: object): boolean =>
  Reflect.get(browser, 'globalPrivacyControl') === true ||
  Reflect.get(browser, 'doNotTrack') === '1';
