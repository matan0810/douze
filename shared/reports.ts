import { SCREENS, type Screen } from './deviceErrors';
import { isId } from './ids';
import { record } from './json';
import { cleanName } from './names';

/**
 * What a person wrote of something that went wrong (DESIGN.md, section 4, "A problem report"):
 * their words, the screen they were on and the version. Nothing of who wrote it is kept.
 */
export const REPORT_MAX = 300;
/** Reports from one account in a day. */
export const REPORTS_PER_DAY = 5;
/** Kept until the admin marks one handled, and never longer than this. */
export const REPORT_DAYS = 90;
/** Reports kept at once: past this no new one is taken. */
export const REPORTS_KEPT = 200;

export interface Report {
  words: string;
  screen: Screen;
  version: string;
}
export interface KeptReport extends Report {
  id: string;
  at: number;
}

const isVersion = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value);

export function parseReport(value: unknown): Report | undefined {
  const json = record(value, ['words', 'screen', 'version']);
  const screen = SCREENS.find((known) => known === json?.screen);
  if (!json || !screen || !isVersion(json.version)) return undefined;
  if (typeof json.words !== 'string' || json.words.length > REPORT_MAX * 2) return undefined;
  const words = cleanName(json.words, REPORT_MAX);
  return words ? { words, screen, version: json.version } : undefined;
}

/** The admin's list. One that this version does not know is left out, not a broken page. */
export function parseReports(value: unknown): KeptReport[] | undefined {
  if (!Array.isArray(value) || value.length > REPORTS_KEPT) return undefined;
  return value.flatMap((raw): KeptReport[] => {
    const json = record(raw, ['id', 'at', 'words', 'screen', 'version']);
    if (!json) return [];
    const { id, at, ...rest } = json;
    const report = parseReport(rest);
    return report && isId(id) && typeof at === 'number' && Number.isSafeInteger(at) && at > 0
      ? [{ ...report, id, at }]
      : [];
  });
}
