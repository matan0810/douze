import { describe, expect, it } from 'vitest';
import type { GroupGames } from '../../shared/groups';
import type { StageView } from '../../shared/years';
import { offers, ownEntries } from './deviceMove';
import { addPlayer, emptyGame, setFinalists, setJoker, setSemiCount, type Game } from './game';

const field = ['israel', 'italy', 'france'];
const semi = ['israel', 'italy', 'france', 'spain'];
const me = { id: 'm'.repeat(22), name: 'מתן', role: 'member' as const };
const adi = { id: 'a'.repeat(22), name: 'עדי', nameEn: 'Adi', role: 'member' as const };

const stage = (over: Partial<StageView> = {}): StageView => ({
  stage: 'final',
  countries: field,
  lockAt: 1,
  joker: false,
  locked: false,
  done: [],
  entries: [],
  result: null,
  ...over,
});
const group = (...stages: StageView[]): GroupGames => ({
  group: { id: 'g'.repeat(22), name: 'החברים', me, members: [adi, me] },
  years: stages.length ? [{ year: 2027, now: 0, info: null, stages }] : [],
});

/** 2027 on the device: Matan and Noa predicted, Tal was only added. */
function device(): Game {
  let game = setFinalists(emptyGame(2027), [...field, 'spain']);
  game = addPlayer(game, 'מתן', ['spain', 'israel', 'italy'], 'p1');
  game = addPlayer(game, 'נועה', ['france'], 'p2');
  game = addPlayer(game, 'טל', [], 'p3');
  return setJoker(game, 'p1', 'israel');
}

describe('what this device holds and the group lacks', () => {
  it('is offered person by person, with only the countries of the stage', () => {
    const [offer] = offers([device()], group(stage()));
    expect(offer).toMatchObject({ year: 2027, open: true });
    expect(offer?.people.map((p) => [p.name.he, p.member?.id, p.entries])).toEqual([
      ['מתן', me.id, [{ stage: 'final', entry: { order: ['israel', 'italy'], joker: null } }]],
      ['נועה', undefined, [{ stage: 'final', entry: { order: ['france'], joker: null } }]],
    ]);
  });

  it('keeps the joker where the group plays with jokers', () => {
    const [offer] = offers([device()], group(stage({ joker: true })));
    expect(offer?.people[0]?.entries[0]?.entry).toMatchObject({ joker: 'israel' });
  });

  it('takes the picks of a semi, each to its own', () => {
    const base = setSemiCount(device(), 2);
    const picks = { player: 'p2', picks: ['italy', 'norway'], reserve: 'spain' };
    const game = {
      ...base,
      semis: base.semis.map((s, i) => (i === 1 ? { ...s, predictions: [picks] } : s)),
    };
    const [offer] = offers([game], group(stage({ stage: 'semi-2', countries: semi })));
    expect(offer?.people.map((p) => p.entries)).toEqual([
      [{ stage: 'semi-2', entry: { picks: ['italy'], reserve: 'spain' } }],
    ]);
  });

  it('never offers what the group has already', () => {
    const entry = { order: ['italy'], joker: null };
    const [offer] = offers([device()], group(stage({ entries: [{ member: me.id, entry }] })));
    expect(offer?.people.map((p) => p.name.he)).toEqual(['נועה']);
    expect(offers([device()], group(stage({ done: [me.id] })))[0]?.people).toHaveLength(1);
  });

  it('waits, without being lost, for a year the group does not play yet', () => {
    const [offer] = offers([device()], group());
    expect(offer).toMatchObject({ open: false });
    expect(offer?.people).toHaveLength(2);
    expect(offers([emptyGame(2028)], group())).toEqual([]);
  });

  it('lets a player save only their own, and only while the stage is open', () => {
    const open = group(stage());
    const person = offers([device()], open)[0]?.people[1];
    const [year] = open.years;
    if (!person || !year) throw new Error('an offer');
    expect(ownEntries(person, year, me.id)).toHaveLength(1);
    const closed = { ...year, stages: [stage({ locked: true })] };
    expect(ownEntries(person, closed, me.id)).toEqual([]);
    const entry = { order: ['italy'], joker: null };
    const has = { ...year, stages: [stage({ entries: [{ member: me.id, entry }] })] };
    expect(ownEntries(person, has, me.id)).toEqual([]);
  });
});
