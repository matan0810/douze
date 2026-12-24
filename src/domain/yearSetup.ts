import type { OfficialDraft, OfficialSetup, OfficialYear } from '../../shared/official';
import type { Stage } from '../../shared/years';
import { emptyGame, sameCountries, setFinalists, type Game } from './game';
import { autoClose } from './groupYear';

/**
 * The official year as the site's admin edits it (DESIGN.md, section 4, "The official year"):
 * a form over a game, turned into the draft that is saved, and what publishing it changes.
 */

/** The next Eurovision still ahead: the final is in May, so from June it is next year's. */
export function comingYear(now: Date): number {
  return now.getFullYear() + (now.getMonth() >= 5 ? 1 : 0);
}

/** The year to prepare next: after the newest, or the coming one. */
export function nextYear(years: readonly number[], now: Date): number {
  return years.length ? Math.max(...years) + 1 : comingYear(now);
}

/** The year in the form: a game, and every country that takes part in the year. */
export interface YearForm extends Game {
  /** The semis and the final are chosen from these. */
  countries: string[];
}

type Setup = OfficialSetup & { stage: Stage };

/** Every country of a year: those listed, and any a stage has, for a year without a list. */
function entrants(listed: readonly string[], fields: readonly (readonly string[])[]): string[] {
  return [...new Set([...listed, ...fields.flat()])];
}

/** The year with other countries in it: one taken out leaves the semis and the final too. */
export function setCountries(form: YearForm, countries: readonly string[]): YearForm {
  const still = (list: readonly string[]) => list.filter((id) => countries.includes(id));
  const semis = form.semis.map((s) => ({ ...s, countries: still(s.countries) }));
  return {
    ...form,
    ...setFinalists({ ...form, semis }, still(form.finalists)),
    countries: [...countries],
  };
}

/** The countries of the year in no semi: the host and those that go straight to the final. */
export function straight(form: YearForm): string[] {
  const semis = new Set(form.semis.flatMap((s) => s.countries));
  return form.countries.filter((id) => !semis.has(id));
}

/** Whether the final's countries wait: they are known only once both semis have a result. */
export function finalWaits(form: YearForm, published: OfficialYear['published']): boolean {
  return form.semis.length > 0 && !form.finalists.length && !qualified(form, published);
}

/** Who came out of the semis, once every one of the form's has its result. */
function qualified(form: YearForm, published: OfficialYear['published']): string[] | undefined {
  const results = (['semi-1', 'semi-2'] as const)
    .slice(0, form.semis.length)
    .map((stage) => published?.stages.find((s) => s.stage === stage)?.result);
  return results.length && results.every((r) => !!r) ? results.flatMap((r) => r ?? []) : undefined;
}

/**
 * What the form starts from: the draft, else what is published, else what the archive knows.
 * Once the semis are over the final's countries fill in by themselves: whoever qualified, and
 * whoever goes straight to it.
 */
export function formOf(year: number, found: OfficialYear | undefined, known?: Game): YearForm {
  const form = savedForm(year, found, known);
  const through = !form.finalists.length && qualified(form, found?.published ?? null);
  return through ? { ...form, finalists: [...through, ...straight(form)] } : form;
}

function savedForm(year: number, found: OfficialYear | undefined, known?: Game): YearForm {
  const from = found?.draft ?? found?.published;
  if (!from) {
    const game = known ? { ...known, players: [] } : emptyGame(year);
    const fields = [game.finalists, ...game.semis.map((s) => s.countries)];
    return { ...game, countries: entrants([], fields) };
  }
  const countries = (stage: Stage) =>
    from.stages.find((s: Setup) => s.stage === stage)?.countries ?? [];
  const semis = (['semi-1', 'semi-2'] as const).filter((s) => countries(s).length > 0);
  const { hostCountry, date, runningOrder } = from.details;
  return {
    ...emptyGame(year),
    countries: poolOf(from),
    finalists: [...countries('final')],
    semis: semis.map((s) => ({
      countries: [...countries(s)],
      qualifiers: null,
      predictions: [],
    })),
    hostCountry,
    date,
    runningOrder: [...runningOrder],
  };
}

/** The countries of a saved or published year. */
function poolOf({ details, stages }: Version): string[] {
  return entrants(
    details.countries,
    stages.map((s) => s.countries),
  );
}

/** What stops a form from being saved. */
export type Missing = 'date' | 'countries' | 'semi';

/** The form's stages with countries, in the stages' own order. */
function fieldsOf(form: Game): [Stage, string[]][] {
  const all: [Stage, readonly string[]][] = [
    ['final', form.finalists],
    ['semi-1', form.semis[0]?.countries ?? []],
    ['semi-2', form.semis[1]?.countries ?? []],
  ];
  return all.flatMap(([stage, list]): [Stage, string[]][] =>
    list.length >= 2 ? [[stage, [...list]]] : [],
  );
}

export function missing(form: Game, published: OfficialYear['published']): Missing | undefined {
  // Without its countries a semi would be left out, and the second would stand as the first.
  if (form.semis.some((s) => s.countries.length < 2)) return 'semi';
  if (form.finalists.length < 2 && !form.semis.length) return 'countries';
  // A year whose stages have all closed needs no date to close them by.
  const closed = (stage: Stage) => published?.stages.some((s) => s.stage === stage && s.locked);
  return !form.date && fieldsOf(form).some(([stage]) => !closed(stage)) ? 'date' : undefined;
}

/**
 * The form as the draft to save. A closed stage stays exactly as it is, and an open one keeps
 * its closing time unless the date of the final moved.
 */
export function draftFrom(form: YearForm, published: OfficialYear['published']): OfficialDraft {
  const before = new Map(published?.stages.map((s) => [s.stage, s]));
  const sameDay = published?.details.date === form.date;
  const fields = new Map(fieldsOf(form));
  const stages = (['final', 'semi-1', 'semi-2'] as const).flatMap((stage): Setup[] => {
    const old = before.get(stage);
    if (old?.locked) return [{ stage, countries: old.countries, lockAt: old.lockAt }];
    const countries = fields.get(stage);
    const lockAt = sameDay && old ? old.lockAt : form.date && autoClose(stage, form.date);
    return countries && lockAt ? [{ stage, countries, lockAt }] : [];
  });
  const { hostCountry, date, runningOrder } = form;
  // A closed stage keeps its countries, and so does the year.
  const countries = entrants(
    form.countries,
    stages.map((s) => s.countries),
  );
  return { details: { hostCountry, date, runningOrder, countries }, stages };
}

/** One thing publishing a draft changes, for the summary shown before it. */
export type Change =
  | { kind: 'date'; date: string | null }
  | { kind: 'host'; country: string | null }
  | { kind: 'order' }
  /** The countries of the year; for a new one, how many. */
  | { kind: 'countries'; added: string[]; removed: string[]; first: boolean }
  | { kind: 'opens'; stage: Stage; countries: string[] }
  | { kind: 'removes'; stage: Stage }
  | { kind: 'fields'; stage: Stage; added: string[]; removed: string[] };

/** A year's details and fields, saved or published: what two versions are compared by. */
type Version = Pick<OfficialDraft, 'details'> & {
  stages: readonly { stage: Stage; countries: string[] }[];
};

/** What the groups will see change once `draft` is published over what they have now. */
export function changesOf(published: Version | null, draft: Version | null): Change[] {
  if (!draft) return [];
  const now = published?.details;
  const next = draft.details;
  const old = (stage: Stage) => published?.stages.find((s) => s.stage === stage);
  const pool = poolOf(draft);
  const known = published ? poolOf(published) : [];
  const added = pool.filter((id) => !known.includes(id));
  const removed = known.filter((id) => !pool.includes(id));
  return [
    ...(next.date !== (now?.date ?? null) ? [{ kind: 'date' as const, date: next.date }] : []),
    ...(next.hostCountry !== (now?.hostCountry ?? null)
      ? [{ kind: 'host' as const, country: next.hostCountry }]
      : []),
    ...(added.length || removed.length
      ? [{ kind: 'countries' as const, added, removed, first: !published }]
      : []),
    ...draft.stages.flatMap(({ stage, countries }): Change[] => {
      const before = old(stage)?.countries;
      if (!before) return [{ kind: 'opens', stage, countries }];
      if (sameCountries(before, countries)) return [];
      return [
        {
          kind: 'fields',
          stage,
          added: countries.filter((id) => !before.includes(id)),
          removed: before.filter((id) => !countries.includes(id)),
        },
      ];
    }),
    ...(published?.stages ?? [])
      .filter((s) => !draft.stages.some((d) => d.stage === s.stage))
      .map(({ stage }) => ({ kind: 'removes' as const, stage })),
    ...(next.runningOrder.join() !== (now?.runningOrder ?? []).join()
      ? [{ kind: 'order' as const }]
      : []),
  ];
}

/** Whether the form holds something its draft, or what is published, does not. */
export function unsavedIn(form: YearForm, found: OfficialYear | undefined): boolean {
  const published = found?.published ?? null;
  const saved = found?.draft ?? published;
  // A semi still without countries is not in any draft: saving says what it lacks.
  if (!saved || form.semis.some((s) => s.countries.length < 2)) return true;
  return changesOf(saved, draftFrom(form, published)).length > 0;
}

/** Whether publishing would close a stage at once, since its time has already passed. */
export function closesNow({ published, draft }: OfficialYear, now: number): boolean {
  return !!draft?.stages.some(
    (s) => s.lockAt <= now && !published?.stages.some((old) => old.stage === s.stage && old.locked),
  );
}

/** Whether the form must keep its semis: one already closed stays in the year. */
export function keepsSemis(published: OfficialYear['published']): boolean {
  return !!published?.stages.some((s) => s.stage !== 'final' && s.locked);
}
