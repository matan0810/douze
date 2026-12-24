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
  type Game,
} from './game';
import { autoClose } from './groupYear';
import {
  changesOf,
  closesNow,
  comingYear,
  draftFrom,
  finalWaits,
  formOf,
  keepsSemis,
  missing,
  nextYear,
  setCountries,
  straight,
  unsavedIn,
  type YearForm,
} from './yearSetup';
import { baselineGame } from '../state/games';

const day = '2027-05-15';
const game = setSemiCountries(
  setSemiCountries(
    setSemiCount(setDate(setFinalists(emptyGame(2027), ['israel', 'italy', 'france']), day), 2),
    0,
    ['israel', 'greece', 'sweden'],
  ),
  1,
  ['norway', 'malta', 'cyprus'],
);
const listed = [...game.finalists, 'greece', 'sweden', 'norway', 'malta', 'cyprus'];
const form: YearForm = { ...game, countries: listed };
/** A change of the game, in the form. */
const but = (next: Game, over: Partial<YearForm> = {}): YearForm => ({
  ...next,
  countries: listed,
  ...over,
});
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
    expect(draft.details).toEqual({
      hostCountry: null,
      date: day,
      runningOrder: [],
      countries: listed,
    });
  });

  it('comes back from its draft as it was, and a draft wins over what is published', () => {
    expect(formOf(2027, { year: 2027, published: null, draft: draftFrom(form, null) })).toEqual(
      form,
    );
    const moved = but(setDate(form, '2027-05-22'));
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

describe('the countries of a year', () => {
  const semisOnly: YearForm = { ...form, finalists: [], countries: [...listed, 'spain'] };
  const year = (over: Partial<Record<Stage, Partial<OfficialStage>>>): OfficialYear => {
    const { details, stages } = draftFrom(semisOnly, null);
    return {
      year: 2027,
      draft: null,
      published: {
        details,
        stages: stages.map((s) => ({ ...s, locked: false, result: null, ...over[s.stage] })),
      },
    };
  };
  const first = { locked: true, result: ['israel', 'greece'] };
  const second = { locked: true, result: ['malta', 'cyprus'] };

  it('go straight to the final when they are in no semi', () => {
    expect(straight(semisOnly)).toEqual(['italy', 'france', 'spain']);
  });

  it('are in the final only once both semis have a result, and then by themselves', () => {
    const half = year({ 'semi-1': first });
    expect(formOf(2027, half).finalists).toEqual([]);
    expect(finalWaits(formOf(2027, half), half.published)).toBe(true);
    const both = year({ 'semi-1': first, 'semi-2': second });
    const next = formOf(2027, both);
    expect(next.finalists).toEqual([
      ...['israel', 'greece', 'malta', 'cyprus'],
      ...['italy', 'france', 'spain'],
    ]);
    expect(finalWaits(next, both.published)).toBe(false);
    expect(unsavedIn(next, both)).toBe(true);
    expect(finalWaits({ ...semisOnly, semis: [] }, null)).toBe(false);
  });

  it('leave the semis and the final when they leave the year', () => {
    const without = setCountries(
      form,
      listed.filter((id) => id !== 'israel'),
    );
    expect(without.finalists).toEqual(['italy', 'france']);
    expect(without.semis[0]?.countries).toEqual(['greece', 'sweden']);
  });

  it('are those of its stages, for a year entered before there was a list', () => {
    const old = live();
    if (!old.published) throw new Error('not published');
    old.published.details.countries = [];
    const known = formOf(2027, old);
    expect(new Set(known.countries)).toEqual(new Set(listed));
    expect(unsavedIn(known, old)).toBe(false);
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
    const later = draftFrom(but(setDate(form, '2027-05-22')), published).stages;
    expect(later[0]?.lockAt).toBe(autoClose('final', '2027-05-22'));
  });

  it('never touches a closed stage: not to reopen it, nor to remove it', () => {
    const { published } = live({ 'semi-1': { locked: true, lockAt: 1 } });
    const draft = draftFrom(but(setSemiCount(setDate(form, '2028-05-20'), 0)), published);
    expect(stagesOf(draft.stages)).toEqual(['final', 'semi-1']);
    expect(draft.stages[1]).toEqual({
      stage: 'semi-1',
      countries: ['israel', 'greece', 'sweden'],
      lockAt: 1,
    });
    expect(keepsSemis(published)).toBe(true);
    expect(keepsSemis(live().published)).toBe(false);
    expect(keepsSemis(null)).toBe(false);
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
    const changes = changesOf(
      year.published,
      draftFrom(but(next, { countries: [...listed, 'spain'] }), year.published),
    );
    expect(changes).toEqual(
      expect.arrayContaining([
        { kind: 'date', date: '2027-05-22' },
        { kind: 'host', country: 'spain' },
        { kind: 'countries', added: ['spain'], removed: [], first: false },
        { kind: 'fields', stage: 'final', added: ['spain'], removed: ['france'] },
        { kind: 'removes', stage: 'semi-2' },
      ]),
    );
    const first = changesOf(null, draftFrom(form, null));
    expect(first.map((c) => c.kind)).toEqual(['date', 'countries', 'opens', 'opens', 'opens']);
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
