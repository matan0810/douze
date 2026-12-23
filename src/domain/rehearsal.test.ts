import { describe, expect, it } from 'vitest';
import { parseGroupGames } from '../../shared/groups';
import { LIMITS } from '../../shared/config';
import { archive } from './archive';
import { groupGame } from './groupYear';
import { ENDINGS, isRehearsed, MAX_REHEARSAL, rehearse, type Plan } from './rehearsal';
import { parseRoute } from './routes';
import { gameStandings } from './stats';
import { game2026 } from './testGame';

const countries = game2026().finalists;
const evening = (plan: Plan) => rehearse(plan, 2027, countries, 'Rehearsal');
const tableOf = (plan: Plan) => {
  const { group, years } = evening(plan);
  const [year] = years;
  if (!year) throw new Error('no year');
  return gameStandings(groupGame(year, group.members));
};

describe('a rehearsal', () => {
  it('is what the server could have sent, up to the largest group', () => {
    expect(MAX_REHEARSAL).toBe(LIMITS.membersPerGroup);
    for (const players of [3, 24, 40]) {
      const games = evening({ players, ending: 'clear', seed: 1 });
      expect(parseGroupGames(JSON.parse(JSON.stringify(games)))).toEqual(games);
      expect(new Set(games.group.members.map((m) => m.name)).size).toBe(players);
      expect(tableOf({ players, ending: 'clear', seed: 1 })).toHaveLength(players);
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

  it('is another evening each time, and the same one from the same number', () => {
    const plan: Plan = { players: 5, ending: 'clear', seed: 7 };
    expect(evening(plan)).toEqual(evening(plan));
    expect(evening({ ...plan, seed: 8 }).years).not.toEqual(evening(plan).years);
  });

  it('borrows no name from the real players', () => {
    const names = evening({ players: 40, ending: 'clear', seed: 1 }).group.members.map(
      (m) => m.name,
    );
    for (const p of archive.players) expect(names).not.toContain(p.name.he);
  });

  it('covers the screens of the evening, and none that writes', () => {
    for (const on of [
      '#/',
      '#/history',
      '#/2027',
      '#/2027/reveal',
      '#/2027/stats',
      '#/2027/player/a',
    ])
      expect(isRehearsed(parseRoute(on)), on).toBe(true);
    const id = 'a'.repeat(22);
    for (const off of [
      '#/mine',
      '#/2027/plan',
      '#/groups',
      `#/group/${id}`,
      '#/admin',
      '#/admin/2027',
    ])
      expect(isRehearsed(parseRoute(off)), off).toBe(false);
  });
});
