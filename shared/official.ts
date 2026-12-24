import { record } from './json';
import {
  countryList,
  isStage,
  isYear,
  MAX_ENTRANTS,
  MAX_YEARS,
  parseResult,
  parseStageSetup,
  parseYearDetails,
  STAGES,
  type Stage,
  type StageSetup,
  type YearDetails,
} from './years';

/**
 * The official years (issue #10; DESIGN.md, section 4, "The official year"): what the site's
 * admin enters once and every group plays. A draft is the admin's own until it is published;
 * then its details, countries and closing times are every group's at once.
 */

/** A stage as the admin sets it; whether the final has jokers is each group's choice. */
export type OfficialSetup = Omit<StageSetup, 'joker'>;

/** What only the admin has of a year's details: every country that takes part in it. */
export interface OfficialDetails extends YearDetails {
  /** Empty for a year entered before there was such a list. */
  countries: string[];
}

export interface OfficialDraft {
  details: OfficialDetails;
  /** In the order of `STAGES`, each at most once. */
  stages: (OfficialSetup & { stage: Stage })[];
}

export interface OfficialStage extends OfficialSetup {
  stage: Stage;
  /** Whether its predictions have closed, by the server's clock. */
  locked: boolean;
  result: string[] | null;
}

export interface OfficialYear {
  year: number;
  /** What every group plays; null for a year not published yet. */
  published: { details: OfficialDetails; stages: OfficialStage[] } | null;
  /** What was saved and not published yet. */
  draft: OfficialDraft | null;
}

export interface Official {
  /** How many groups there are: a published year opens in all of them. */
  groups: number;
  /** Newest first. */
  years: OfficialYear[];
}

function parseSetup(stage: Stage, countries: unknown, lockAt: unknown): OfficialSetup | undefined {
  const setup = parseStageSetup(stage, { countries, lockAt, joker: false });
  return setup && { countries: setup.countries, lockAt: setup.lockAt };
}

/** Stages by their order, or undefined when one is bad or there twice. */
function parseStages<T extends { stage: Stage }>(
  value: unknown,
  parse: (raw: unknown) => T | undefined,
): T[] | undefined {
  if (!Array.isArray(value) || value.length > STAGES.length) return undefined;
  const stages = value.flatMap((raw) => parse(raw) ?? []);
  if (new Set(stages.map((s) => s.stage)).size !== value.length) return undefined;
  return stages.sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage));
}

export function parseOfficialDetails(value: unknown): OfficialDetails | undefined {
  const json = record(value, ['hostCountry', 'date', 'runningOrder', 'countries']);
  if (!json) return undefined;
  const { countries: list = [], ...rest } = json;
  const details = parseYearDetails(rest);
  const countries = countryList(list, MAX_ENTRANTS);
  return details && countries && { ...details, countries };
}

/** Whether every stage takes its countries from the year's own, where those are listed. */
function within({ countries }: OfficialDetails, stages: readonly OfficialSetup[]): boolean {
  return (
    !countries.length || stages.every((s) => s.countries.every((id) => countries.includes(id)))
  );
}

export function parseDraft(value: unknown): OfficialDraft | undefined {
  const json = record(value, ['details', 'stages']);
  const details = parseOfficialDetails(json?.details);
  const stages = parseStages(json?.stages, (raw) => {
    const item = record(raw, ['stage', 'countries', 'lockAt']);
    if (!item || !isStage(item.stage)) return undefined;
    const setup = parseSetup(item.stage, item.countries, item.lockAt);
    return setup && { stage: item.stage, ...setup };
  });
  return details && stages && within(details, stages) ? { details, stages } : undefined;
}

function parsePublished(value: unknown): OfficialYear['published'] | undefined {
  const json = record(value, ['details', 'stages']);
  const details = parseOfficialDetails(json?.details);
  const stages = parseStages(json?.stages, (raw): OfficialStage | undefined => {
    const item = record(raw, ['stage', 'countries', 'lockAt', 'locked', 'result']);
    if (!item || !isStage(item.stage) || typeof item.locked !== 'boolean') return undefined;
    const setup = parseSetup(item.stage, item.countries, item.lockAt);
    if (!setup) return undefined;
    const result =
      item.result === null ? null : parseResult(item.stage, item.result, setup.countries);
    return result === undefined
      ? undefined
      : { stage: item.stage, ...setup, locked: item.locked, result };
  });
  return details && stages ? { details, stages } : undefined;
}

export function parseOfficial(value: unknown): Official | undefined {
  const json = record(value, ['groups', 'years']);
  if (!json || typeof json.groups !== 'number' || !Array.isArray(json.years)) return undefined;
  // A year being drafted may be one more than those published.
  if (json.years.length > MAX_YEARS * 2) return undefined;
  const years = json.years.flatMap((raw): OfficialYear[] => {
    const item = record(raw, ['year', 'published', 'draft']);
    if (!item || !isYear(item.year)) return [];
    const published = item.published === null ? null : parsePublished(item.published);
    const draft = item.draft === null ? null : parseDraft(item.draft);
    return published === undefined || draft === undefined
      ? []
      : [{ year: item.year, published, draft }];
  });
  return years.length === json.years.length ? { groups: json.groups, years } : undefined;
}

/** What the admin did, for the log. */
export const OFFICIAL_ACTIONS = [
  'draft.save',
  'draft.discard',
  'year.publish',
  'year.withdraw',
  'stage.close',
  'result.set',
  'result.clear',
  'message.set',
  'message.clear',
  'songs.start',
  'songs.end',
  'groups.pause',
  'groups.resume',
  'signIn.pause',
  'signIn.resume',
  'group.handover',
] as const;
export type OfficialAction = (typeof OFFICIAL_ACTIONS)[number];

export interface OfficialLogEntry {
  at: number;
  action: OfficialAction;
  /** The year, and the stage when there is one: `2027 final`; a group's id; or nothing. */
  subject: string;
}

/** The most log lines sent at once. */
export const OFFICIAL_LOG_SHOWN = 100;

export function parseOfficialLog(value: unknown): OfficialLogEntry[] | undefined {
  if (!Array.isArray(value) || value.length > OFFICIAL_LOG_SHOWN) return undefined;
  const lines = value.flatMap((raw): OfficialLogEntry[] => {
    const json = record(raw, ['at', 'action', 'subject']);
    const action = OFFICIAL_ACTIONS.find((known) => known === json?.action);
    if (!json || typeof json.at !== 'number' || typeof json.subject !== 'string' || !action)
      return [];
    return [{ at: json.at, action, subject: json.subject.slice(0, 40) }];
  });
  return lines.length === value.length ? lines : undefined;
}
