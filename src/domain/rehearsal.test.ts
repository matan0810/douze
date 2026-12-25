import { describe, expect, it } from 'vitest';
import { LIMITS } from '../../shared/config';
import { parseGroupGames } from '../../shared/groups';
import type { Entry, Stage } from '../../shared/years';
import { archive } from './archive';
import { groupGame } from './groupYear';
import { myTurn } from './myTurn';
import {
  ENDINGS,
  groupAt,
  isRehearsed,
  MAX_REHEARSAL,
  REHEARSAL_ID,
  rehearse,
  STEPS,
  type Field,
  type Plan,
  type Step,
} from './rehearsal';
import { parseRoute } from './routes';
import { seasonStandings } from './season';
import { semiStandings } from './semis';
import { gameStandings } from './stats';
import { game2026 } from './testGame';

const past = game2026();
const semis = past.semis.map((s) => s.countries);
const straight = past.finalists.filter((id) => !semis.flat().includes(id));
const field: Field = { semis, straight };
const NOW = Date.UTC(2027, 4, 11);

type Asked = Omit<Plan, 'semis'> & { semis?: boolean };
const evening = (plan: Asked) => rehearse({ semis: true, ...plan }, 2027, field, 'Rehearsal');
const at = (plan: Asked, step: Step, mine: ReadonlyMap<Stage, Entry> = new Map()) =>
  groupAt(evening(plan), step, mine, NOW);
const gameOf = (plan: Asked) => {
  const { group, years } = at(plan, 'over');
  const [year] = years;
  if (!year) throw new Error('no year');
  return groupGame(year, group.members);
};
const tableOf = (plan: Asked) => gameStandings(gameOf(plan));

describe('a rehearsal', () => {
  it('is what the server could have sent at every step, up to the largest group', () => {
    expect(MAX_REHEARSAL).toBe(LIMITS.membersPerGroup);
    for (const players of [3, 24, 40]) {
      const plan: Asked = { players, ending: 'clear', seed: 1 };
      for (const step of STEPS) {
        const games = at(plan, step);
        expect(parseGroupGames(JSON.parse(JSON.stringify(games))), step).toEqual(games);
        expect(new Set(games.group.members.map((m) => m.name)).size).toBe(players);
      }
      expect(tableOf(plan)).toHaveLength(players);
    }
  });

  it.each(ENDINGS)('ends as asked, whatever the size and the evening: %s', (ending) => {
    for (const players of [3, 4, 9, 24, 40])
      for (let seed = 1; seed <= 4; seed++) {
        const [a, b, c] = tableOf({ players, ending, seed });
        const gap = (a?.total ?? 0) - (b?.total ?? 0);
        const what = `${players} players, evening ${seed}`;
        expect(a?.rank, what).toBe(1);
        if (ending === 'clear') expect(gap, what).toBeGreaterThanOrEqual(5);
        if (ending === 'close') expect([1, 2], what).toContain(gap);
        if (ending === 'tie') {
          expect(b?.rank, what).toBe(1);
          expect(b?.rows, what).not.toEqual(a?.rows);
        }
        // The next may share the second place, never the first.
        expect(c?.rank, what).toBeGreaterThan(1);
      }
  });

  it('ends level also on the evenings that are hard to level', () => {
    for (const seed of [1979, 2061, 2164, 21372, 41553]) {
      const [a, b, c] = tableOf({ players: 5, ending: 'tie', seed });
      expect([a?.rank, b?.rank], `evening ${seed}`).toEqual([1, 1]);
      expect(b?.rows, `evening ${seed}`).not.toEqual(a?.rows);
      expect(c?.rank, `evening ${seed}`).toBeGreaterThan(1);
    }
  });

  it('goes through the year: both semis, then the final among whoever came out of them', () => {
    const plan: Asked = { players: 6, ending: 'close', seed: 3 };
    const stages = (step: Step) =>
      at(plan, step).years[0]?.stages.map((s) => [s.stage, s.locked, s.result !== null]);
    expect(stages('semis')).toEqual([
      ['semi-1', false, false],
      ['semi-2', false, false],
    ]);
    expect(stages('semisClosed')).toEqual([
      ['semi-1', true, false],
      ['semi-2', true, false],
    ]);
    const over = [
      ['semi-1', true, true],
      ['semi-2', true, true],
    ];
    expect(stages('final')).toEqual([['final', false, false], ...over]);
    expect(stages('finalClosed')).toEqual([['final', true, false], ...over]);
    expect(stages('over')).toEqual([['final', true, true], ...over]);
    const game = gameOf(plan);
    expect(new Set(game.finalists)).toEqual(
      new Set([...straight, ...game.semis.flatMap((s) => s.qualifiers ?? [])]),
    );
    expect(
      semiStandings(game.semis[0] ?? { countries: [], qualifiers: null, predictions: [] }),
    ).toHaveLength(6);
    expect(seasonStandings(game)).toHaveLength(6);
  });

  it('may be of the final alone', () => {
    const plan: Asked = { players: 4, ending: 'clear', seed: 2, semis: false };
    expect(at(plan, 'final').years[0]?.stages.map((s) => s.stage)).toEqual(['final']);
    expect(gameOf(plan).options.season).toBe(false);
    expect(gameOf(plan).finalists).toHaveLength(straight.length + 20);
  });

  it('takes my prediction, and shows the others only once the stage closes', () => {
    const plan: Asked = { players: 5, ending: 'clear', seed: 4 };
    const { group, years } = at(plan, 'final');
    expect(myTurn({ group, years }, 2027)).toMatchObject({ kind: 'predict', placed: 0 });
    expect(years[0]?.stages[0]?.entries).toEqual([]);
    expect(years[0]?.stages[0]?.done).toHaveLength(4);
    const order = [...(years[0]?.stages[0]?.countries ?? [])];
    const mine = new Map<Stage, Entry>([['final', { order, joker: null }]]);
    const open = at(plan, 'final', mine).years[0]?.stages[0];
    expect(open?.entries.map((e) => e.member)).toEqual([group.me.id]);
    expect(open?.done).toHaveLength(5);
    const closed = at(plan, 'over', mine).years[0]?.stages[0];
    expect(closed?.entries).toHaveLength(5);
    expect(closed?.entries.find((e) => e.member === group.me.id)?.entry).toEqual({
      order,
      joker: null,
    });
  });

  it('is another evening each time, and the same one from the same number', () => {
    const plan: Asked = { players: 5, ending: 'clear', seed: 7 };
    expect(evening(plan)).toEqual(evening(plan));
    expect(evening({ ...plan, seed: 8 }).acts).not.toEqual(evening(plan).acts);
  });

  it('borrows no name from the real players', () => {
    const names = evening({ players: 40, ending: 'clear', seed: 1 }).group.members.map(
      (m) => m.name,
    );
    for (const p of archive.players) expect(names).not.toContain(p.name.he);
  });

  it('covers the screens of the year, and none of the real group', () => {
    for (const on of [
      '#/',
      '#/mine',
      '#/history',
      '#/2027',
      '#/2027/plan',
      '#/2027/semi-1',
      '#/2027/season',
      '#/2027/reveal',
      '#/2027/stats',
      '#/2027/player/a',
      `#/group/${REHEARSAL_ID}/2027`,
    ])
      expect(isRehearsed(parseRoute(on)), on).toBe(true);
    const id = 'a'.repeat(22);
    for (const off of [
      '#/groups',
      '#/settings',
      `#/group/${id}`,
      `#/group/${id}/2027`,
      `#/group/${REHEARSAL_ID}`,
      '#/admin',
      '#/admin/2027',
    ])
      expect(isRehearsed(parseRoute(off)), off).toBe(false);
  });
});
