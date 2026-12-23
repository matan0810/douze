import { describe, expect, it } from 'vitest';
import type { OfficialStage, OfficialYear } from '../../shared/official';
import type { Stage } from '../../shared/years';
import {
  emptyGame,
  setDate,
  setFinalists,
  setHostCountry,
  setSemiCount,
  setSemiCountries,
} from './game';
import { autoClose } from './groupYear';
import {
  changesOf,
  closesNow,
  comingYear,
  draftFrom,
  fewestSemis,
  formOf,
  missing,
  nextYear,
} from './yearSetup';
import { baselineGame } from '../state/games';

const day = '2027-05-15';
const form = setSemiCountries(
  setSemiCountries(
    setSemiCount(setDate(setFinalists(emptyGame(2027), ['israel', 'italy', 'france']), day), 2),
    0,
    ['israel', 'greece', 'sweden'],
  ),
  1,
  ['norway', 'malta', 'cyprus'],
);
const live = (over: Partial<Record<Stage, Partial<OfficialStage>>> = {}): OfficialYear => {
  const { details, stages } = draftFrom(form, null);
  return {
    year: 2027,
    draft: null,
    published: {
      details,
      stages: stages.map((s) => ({ ...s, locked: false, result: null, ...over[s.stage] })),
    },
  };
};
const stagesOf = (list: readonly { stage: Stage }[]) => list.map((s) => s.stage);

describe('which year is next', () => {
  it('is the coming May, then one after the newest', () => {
    expect(comingYear(new Date(2027, 4, 20))).toBe(2027);
    expect(comingYear(new Date(2026, 11, 23))).toBe(2027);
    expect(nextYear([], new Date(2026, 11, 23))).toBe(2027);
    expect(nextYear([2024, 2026, 2025], new Date(2026, 1, 1))).toBe(2027);
  });
});

describe('preparing a year', () => {
  it('sends every stage with its closing time, and the details', () => {
    const draft = draftFrom(form, null);
    expect(stagesOf(draft.stages)).toEqual(['final', 'semi-1', 'semi-2']);
    expect(draft.stages[0]?.lockAt).toBe(autoClose('final', day));
    expect(draft.details).toEqual({ hostCountry: null, date: day, runningOrder: [] });
  });

  it('comes back from its draft as it was, and a draft wins over what is published', () => {
    expect(formOf(2027, { year: 2027, published: null, draft: draftFrom(form, null) })).toEqual(
      form,
    );
    const moved = setDate(form, '2027-05-22');
    const both = { ...live(), draft: draftFrom(moved, live().published) };
    expect(formOf(2027, both).date).toBe('2027-05-22');
    expect(formOf(2027, live())).toEqual(form);
  });

  it("starts a year the archive knows from it, without anyone's predictions", () => {
    const known = formOf(2026, undefined, baselineGame(2026));
    expect(known.finalists).toHaveLength(25);
    expect(known.players).toEqual([]);
    expect(missing(known, null)).toBeUndefined();
  });

  it('may start with the semis alone: the final is known only after them', () => {
    const semisOnly = { ...form, finalists: [] };
    expect(missing(semisOnly, null)).toBeUndefined();
    expect(stagesOf(draftFrom(semisOnly, null).stages)).toEqual(['semi-1', 'semi-2']);
  });

  it('says what is missing', () => {
    expect(missing(setDate(form, null), null)).toBe('date');
    expect(missing(emptyGame(2027), null)).toBe('countries');
    expect(missing(setSemiCountries(form, 1, []), null)).toBe('semi');
  });
});

describe('changing a published year', () => {
  it('has nothing to say while nothing changed', () => {
    const year = live();
    const draft = draftFrom(formOf(2027, year), year.published);
    expect(changesOf(year.published, draft)).toEqual([]);
    expect(changesOf(year.published, null)).toEqual([]);
  });

  it('keeps a closing time that was moved, unless the final moves to another day', () => {
    const { published } = live({ final: { lockAt: 1234 } });
    expect(draftFrom(form, published).stages[0]?.lockAt).toBe(1234);
    const later = draftFrom(setDate(form, '2027-05-22'), published).stages;
    expect(later[0]?.lockAt).toBe(autoClose('final', '2027-05-22'));
  });

  it('never touches a closed stage: not to reopen it, nor to remove it', () => {
    const { published } = live({ 'semi-1': { locked: true, lockAt: 1 } });
    const draft = draftFrom(setSemiCount(setDate(form, '2028-05-20'), 0), published);
    expect(stagesOf(draft.stages)).toEqual(['final', 'semi-1']);
    expect(draft.stages[1]).toEqual({
      stage: 'semi-1',
      countries: ['israel', 'greece', 'sweden'],
      lockAt: 1,
    });
    expect(fewestSemis(published)).toBe(1);
    expect(fewestSemis(null)).toBe(0);
  });

  it('needs no date once every stage has closed, unless one is added', () => {
    const shut = { locked: true, lockAt: 1 };
    const { published } = live({ 'semi-1': shut, 'semi-2': shut });
    if (!published) throw new Error('not published');
    const semis = { ...published, stages: published.stages.slice(1) };
    const undated = { ...setDate(form, null), finalists: [] };
    expect(missing(undated, semis)).toBeUndefined();
    expect(missing(setFinalists(undated, ['israel', 'italy']), semis)).toBe('date');
  });

  it('is summed up before it reaches the groups', () => {
    const year = live();
    const next = setSemiCount(
      setHostCountry(
        setDate(setFinalists(form, ['israel', 'italy', 'spain']), '2027-05-22'),
        'spain',
        new Set(['spain']),
      ),
      1,
    );
    const changes = changesOf(year.published, draftFrom(next, year.published));
    expect(changes).toEqual(
      expect.arrayContaining([
        { kind: 'date', date: '2027-05-22' },
        { kind: 'host', country: 'spain' },
        { kind: 'fields', stage: 'final', added: ['spain'], removed: ['france'] },
        { kind: 'removes', stage: 'semi-2' },
      ]),
    );
    const first = changesOf(null, draftFrom(form, null));
    expect(first.map((c) => c.kind)).toEqual(['date', 'opens', 'opens', 'opens']);
  });

  it('warns when a stage would close at once, but not for one already closed', () => {
    const at = Date.UTC(2030, 0, 1);
    const draft = draftFrom(form, null);
    expect(closesNow({ year: 2027, published: null, draft }, at)).toBe(true);
    expect(closesNow({ year: 2027, published: null, draft }, 0)).toBe(false);
    const shut = { locked: true, lockAt: 1 };
    const { published } = live({ final: shut, 'semi-1': shut, 'semi-2': shut });
    expect(closesNow({ year: 2027, published, draft: draftFrom(form, published) }, at)).toBe(false);
  });
});
