import { describe, expect, it } from 'vitest';
import type { StageView, YearView } from '../../shared/years';
import {
  emptyGame,
  setDate,
  setFinalists,
  setOptions,
  setSemiCount,
  setSemiCountries,
} from './game';
import { autoClose, infoFromGame, stagesFromGame } from './groupYear';
import { changesOf, comingYear, draftOf, fewestSemis, missing, nextYear } from './yearSetup';

const day = '2027-05-15';
const year = setSemiCountries(
  setSemiCountries(
    setSemiCount(setDate(setFinalists(emptyGame(2027), ['israel', 'italy', 'france']), day), 2),
    0,
    ['israel', 'greece', 'sweden'],
  ),
  1,
  ['norway', 'malta', 'cyprus'],
);
const unopened: YearView = { year: 2027, now: 0, info: null, stages: [] };
const opened = (over: Partial<Record<string, Partial<StageView>>> = {}): YearView => ({
  ...unopened,
  info: infoFromGame(year, day),
  stages: stagesFromGame(year, day).map(([stage, setup]) => ({
    stage,
    ...setup,
    locked: false,
    done: [],
    entries: [],
    result: null,
    ...over[stage],
  })),
});

describe('which year is next', () => {
  it('is the coming May, then one after the newest', () => {
    expect(comingYear(new Date(2027, 4, 20))).toBe(2027);
    expect(comingYear(new Date(2026, 11, 23))).toBe(2027);
    expect(nextYear([], new Date(2026, 11, 23))).toBe(2027);
    expect(nextYear([2024, 2026, 2025], new Date(2026, 1, 1))).toBe(2027);
  });
});

describe('opening a year', () => {
  it('starts from what this device knows, and sends every stage and the details', () => {
    const draft = draftOf(unopened, year);
    expect(draft).toEqual(year);
    const { set, remove, info } = changesOf(unopened, draft);
    expect(set.map(([stage]) => stage)).toEqual(['final', 'semi-1', 'semi-2']);
    expect(remove).toEqual([]);
    expect(info?.date).toBe(day);
  });

  it('may start with the semis alone: the final is known only after them', () => {
    const semisOnly = { ...year, finalists: [] };
    expect(missing(semisOnly, unopened)).toBeUndefined();
    expect(changesOf(unopened, semisOnly).set.map(([s]) => s)).toEqual(['semi-1', 'semi-2']);
  });

  it('says what is missing', () => {
    expect(missing(setDate(year, null), unopened)).toBe('date');
    expect(missing(emptyGame(2027), unopened)).toBe('countries');
    expect(missing(setSemiCountries(year, 1, []), unopened)).toBe('semi');
  });
});

describe('changing a year', () => {
  it('has nothing to send while nothing changed', () => {
    const view = opened();
    expect(changesOf(view, draftOf(view, undefined))).toEqual({
      set: [],
      remove: [],
      info: undefined,
    });
  });

  it('keeps a closing time a manager moved, unless the final moves to another day', () => {
    const view = opened({ final: { lockAt: 1234 } });
    const draft = draftOf(view, undefined);
    const [joker] = changesOf(view, setOptions(draft, { joker: true })).set;
    expect(joker?.[1]).toMatchObject({ joker: true, lockAt: 1234 });
    const later = changesOf(view, setDate(draft, '2027-05-22')).set;
    expect(later).toHaveLength(3);
    expect(later[0]?.[1].lockAt).toBe(autoClose('final', '2027-05-22'));
  });

  it('never touches a closed stage: not to reopen it, nor to remove it', () => {
    const view = opened({ 'semi-1': { locked: true, lockAt: 1 } });
    const draft = draftOf(view, undefined);
    const moved = changesOf(view, setDate(draft, '2028-05-20'));
    expect(moved.set.map(([stage]) => stage)).toEqual(['final', 'semi-2']);
    expect(changesOf(view, setSemiCount(draft, 0)).remove).toEqual(['semi-2']);
    expect(fewestSemis(view)).toBe(1);
  });

  it('needs no date once every stage has closed', () => {
    const shut = { locked: true, lockAt: 1 };
    const view = { ...opened({ final: shut, 'semi-1': shut, 'semi-2': shut }), info: null };
    expect(missing(draftOf(view, undefined), view)).toBeUndefined();
    // Unless a stage is added, which has to close some day: the final, after the semis.
    const semis = { ...view, stages: view.stages.slice(1) };
    const draft = draftOf(semis, undefined);
    expect(missing(draft, semis)).toBeUndefined();
    const final = setFinalists(draft, ['israel', 'italy']);
    expect(missing(final, semis)).toBe('date');
    expect(changesOf(semis, setDate(final, day)).set.map(([s]) => s)).toEqual(['final']);
  });
});
