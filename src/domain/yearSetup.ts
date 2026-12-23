import type { Stage, StageSetup, YearInfo, YearView } from '../../shared/years';
import { emptyGame, sameCountries, type Game } from './game';
import { groupGame, infoFromGame, stagesFromGame } from './groupYear';

/**
 * Opening a year in a group, and changing it later (DESIGN.md, section 4, "Managing"): a
 * manager edits a draft, and what changed is sent when they save.
 */

/** The next Eurovision still ahead: the final is in May, so from June it is next year's. */
export function comingYear(now: Date): number {
  return now.getFullYear() + (now.getMonth() >= 5 ? 1 : 0);
}

/** The year a manager opens next: after the group's newest, or the coming one. */
export function nextYear(years: readonly number[], now: Date): number {
  return years.length ? Math.max(...years) + 1 : comingYear(now);
}

/**
 * What the form starts from: the group's own year, or for a year it does not play yet, what
 * this device knows of it (the archive, or a final started here before 1.0.0).
 */
export function draftOf(view: YearView, known: Game | undefined): Game {
  if (view.stages.length) return groupGame(view, []);
  return known ?? emptyGame(view.year);
}

/** What stops a draft from being saved. */
export type Missing = 'date' | 'countries' | 'semi';

export function missing(draft: Game, view: YearView): Missing | undefined {
  // Without its countries a semi would be left out, and the second would stand as the first.
  if (draft.semis.some((s) => s.countries.length < 2)) return 'semi';
  if (draft.finalists.length < 2 && !draft.semis.length) return 'countries';
  // A year whose stages have all closed needs no date to close them by.
  const has = (stage: Stage) => view.stages.some((s) => s.stage === stage);
  const adding =
    (draft.finalists.length > 0 && !has('final')) ||
    (draft.semis.length > 0 && !has('semi-1')) ||
    (draft.semis.length > 1 && !has('semi-2'));
  const open = adding || view.stages.some((s) => !s.locked);
  return !draft.date && open ? 'date' : undefined;
}

export interface Changes {
  set: [Stage, StageSetup][];
  remove: Stage[];
  /** The year's details, when they changed. */
  info: YearInfo | undefined;
}

/**
 * What a saved draft changes. A closed stage stays exactly as it is, and an open one keeps its
 * closing time unless the date of the final moved.
 */
export function changesOf(view: YearView, draft: Game): Changes {
  const wanted = draft.date ? stagesFromGame(draft, draft.date) : [];
  const before = new Map(view.stages.map((s) => [s.stage, s]));
  const sameDay = view.info?.date === draft.date;
  const set = wanted.flatMap(([stage, setup]): Changes['set'] => {
    const old = before.get(stage);
    if (!old) return [[stage, setup]];
    if (old.locked) return [];
    const next = sameDay ? { ...setup, lockAt: old.lockAt } : setup;
    const same =
      sameCountries(old.countries, next.countries) &&
      old.lockAt === next.lockAt &&
      old.joker === next.joker;
    return same ? [] : [[stage, next]];
  });
  const remove = view.stages
    .filter((s) => !s.locked && s.stage !== 'final' && !hasSemi(draft, s.stage))
    .map((s) => s.stage);
  const info = infoFromGame(draft, draft.date);
  return {
    set,
    remove,
    info: JSON.stringify(info) === JSON.stringify(view.info) ? undefined : info,
  };
}

function hasSemi(draft: Game, stage: Stage): boolean {
  return draft.semis.length > (stage === 'semi-1' ? 0 : 1);
}

/** How many semis the draft must keep: those already closed stay in the year. */
export function fewestSemis(view: YearView): number {
  const closed = (stage: Stage) => view.stages.some((s) => s.stage === stage && s.locked);
  return closed('semi-2') ? 2 : closed('semi-1') ? 1 : 0;
}
