import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GroupGames } from '../../../shared/groups';
import type { Movable } from '../../domain/deviceMove';
import { api } from '../../net/api';
import { moveOffer } from './moveOffer';

const me = { id: 'm'.repeat(22), name: 'מתן', role: 'member' as const };
const adi = { id: 'a'.repeat(22), name: 'עדי', role: 'member' as const };
const view = {
  year: 2027,
  now: 0,
  info: null,
  stages: [
    {
      stage: 'final' as const,
      countries: ['israel', 'italy'],
      lockAt: 1,
      joker: false,
      locked: false,
      done: [],
      entries: [],
      result: null,
    },
  ],
};
const source: GroupGames = {
  group: { id: 'g'.repeat(22), name: 'החברים', me, members: [me, adi] },
  years: [view],
};
const person = (id: string, name: string, member?: Movable['member']): Movable => ({
  id,
  name: { he: name, en: name },
  ...(member ? { member } : {}),
  entries: [{ stage: 'final', entry: { order: ['israel'], joker: null } }],
});
const offer = {
  year: 2027,
  open: true,
  people: [person('p1', 'מתן', me), person('p2', 'עדי', adi), person('p3', 'נועה')],
};
const names = (people: Movable[]) => people.map((p) => p.name.he);

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('moving a year from the device', () => {
  it("says whose predictions a player's move leaves only on the device", async () => {
    const save = vi.spyOn(api, 'saveEntry').mockResolvedValue({ ok: true, value: view });
    const answer = await moveOffer(offer, source, 'p1', false);
    expect(save).toHaveBeenCalledTimes(1);
    expect(answer.ok && [answer.count, names(answer.left)]).toEqual([1, ['עדי', 'נועה']]);
  });

  it("says so for a name its person holds, in a manager's move", async () => {
    vi.spyOn(api, 'moveIn').mockImplementation((_group, _year, { name }) =>
      Promise.resolve(
        name === 'עדי' ? { ok: false, error: 'name-taken' } : { ok: true, value: view },
      ),
    );
    const answer = await moveOffer(offer, source, 'p1', true);
    expect(answer.ok && [answer.count, names(answer.left)]).toEqual([2, ['עדי']]);
  });

  it('stops at a failure, so nothing is taken for moved', async () => {
    vi.spyOn(api, 'moveIn').mockResolvedValue({ ok: false, error: 'network' });
    expect(await moveOffer(offer, source, 'p1', true)).toEqual({ ok: false, error: 'network' });
  });
});
