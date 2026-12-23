import type { OfficialDraft, OfficialSetup, OfficialYear } from '../../shared/official';
import type { Stage } from '../../shared/years';
import { emptyGame, sameCountries, type Game } from './game';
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

type Setup = OfficialSetup & { stage: Stage };

/** What the form starts from: the draft, else what is published, else what the archive knows. */
export function formOf(year: number, found: OfficialYear | undefined, known?: Game): Game {
  const from = found?.draft ?? found?.published;
  if (!from) return known ? { ...known, players: [] } : emptyGame(year);
  const countries = (stage: Stage) =>
    from.stages.find((s: Setup) => s.stage === stage)?.countries ?? [];
  const semis = (['semi-1', 'semi-2'] as const).filter((s) => countries(s).length > 0);
  const { hostCountry, date, runningOrder } = from.details;
  return {
    ...emptyGame(year),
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
export function draftFrom(form: Game, published: OfficialYear['published']): OfficialDraft {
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
  return { details: { hostCountry, date, runningOrder }, stages };
}

/** One thing publishing a draft changes, for the summary shown before it. */
export type Change =
  | { kind: 'date'; date: string | null }
  | { kind: 'host'; country: string | null }
  | { kind: 'order' }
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
  return [
    ...(next.date !== (now?.date ?? null) ? [{ kind: 'date' as const, date: next.date }] : []),
    ...(next.hostCountry !== (now?.hostCountry ?? null)
      ? [{ kind: 'host' as const, country: next.hostCountry }]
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
export function unsavedIn(form: Game, found: OfficialYear | undefined): boolean {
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

/** How many semis the form must keep: those already closed stay in the year. */
export function fewestSemis(published: OfficialYear['published']): number {
  const closed = (stage: Stage) => published?.stages.some((s) => s.stage === stage && s.locked);
  return closed('semi-2') ? 2 : closed('semi-1') ? 1 : 0;
}
