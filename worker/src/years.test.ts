import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseGroupGames } from '../../shared/groups';
import { parseYears, parseYearView, type YearView } from '../../shared/years';
import { admin, call, create, joined, publishYear } from '../test/client';

const final = ['albania', 'armenia', 'australia', 'austria'];
const semi = ['belgium', 'croatia', 'cyprus', 'czechia', 'denmark'];

afterEach(() => {
  vi.useRealTimers();
});

async function view(answer: Response): Promise<YearView> {
  const parsed = parseYearView(await answer.json());
  if (!parsed) throw new Error('not a year');
  return parsed;
}

/** A group with a manager and a player, with jokers, and 2027 published, closing in an hour. */
async function season() {
  const boss = await admin();
  const owner = await create();
  const player = await joined(owner.group.id, owner.invite, 'עדי');
  const lockAt = Date.now() + 60 * 60 * 1000;
  const base = `/groups/${owner.group.id}/years/2027`;
  const stages = [
    { stage: 'final' as const, countries: final, lockAt },
    { stage: 'semi-1' as const, countries: semi, lockAt: lockAt - 1000 },
  ];
  await publishYear(boss.token, 2027, stages);
  const set = await call('PUT', base, { token: owner.token, body: { joker: true, season: true } });
  expect(set.status).toBe(200);
  const close = (stage: string) =>
    call('POST', `/official/2027/${stage}/close`, { token: boss.token });
  return { boss, owner, player, lockAt, base, stages, close };
}

describe("a group's years", () => {
  it('are the published ones, open in every group by themselves', async () => {
    const { player } = await season();
    // One made after the year was published plays it too, with the defaults.
    const other = await create('אחרים', 'דנה');
    for (const [id, token] of [
      [player.group.id, player.token],
      [other.group.id, other.token],
    ] as const) {
      const games = parseGroupGames(
        await (await call('GET', `/groups/${id}/games`, { token })).json(),
      );
      expect(games?.years.map((y) => [y.year, y.stages.map((s) => s.countries)])).toEqual([
        [2027, [final, semi]],
      ]);
    }
    const theirs = await view(
      await call('GET', `/groups/${other.group.id}/years/2027`, { token: other.token }),
    );
    expect(theirs.stages[0]?.joker).toBe(false);
    expect(theirs.info?.season).toBe(true);
  });

  it('leave out a final that was over before the group was made', async () => {
    const { lockAt, owner } = await season();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(lockAt + 1000);
    const late = await create('מאוחרים', 'נועה');
    const years = async (id: string, token: string) =>
      parseYears(await (await call('GET', `/groups/${id}/years`, { token })).json());
    expect(await years(late.group.id, late.token)).toEqual([]);
    expect(await years(owner.group.id, owner.token)).toEqual([2027]);
    const entry = await call('PUT', `/groups/${late.group.id}/years/2027/final/entry`, {
      token: late.token,
      body: { order: final, joker: null },
    });
    expect(entry.status).toBe(404);
  });

  it('cannot be changed by a group: no countries, no closing, no result of its own', async () => {
    const { owner, base } = await season();
    const send = (method: string, path: string, body?: unknown) =>
      call(method, `${base}${path}`, { token: owner.token, ...(body ? { body } : {}) });
    const setup = { countries: semi, lockAt: Date.now() + 1000, joker: false };
    expect((await send('PUT', '/final', setup)).status).toBe(404);
    expect((await send('DELETE', '/semi-1')).status).toBe(404);
    expect((await send('POST', '/final/close')).status).toBe(404);
    expect((await send('PUT', '/final/result', { result: final })).status).toBe(404);
    expect((await view(await call('GET', base, { token: owner.token }))).stages).toHaveLength(2);
  });

  it('are listed and read by members only', async () => {
    const { owner, player, base } = await season();
    const list = await call('GET', `/groups/${owner.group.id}/years`, { token: player.token });
    expect(parseYears(await list.json())).toEqual([2027]);
    const year = await view(await call('GET', base, { token: player.token }));
    expect(year.stages.map((s) => s.stage)).toEqual(['final', 'semi-1']);
    expect((await call('GET', base)).status).toBe(401);
    const stranger = await create('אחרים', 'דנה');
    expect((await call('GET', base, { token: stranger.token })).status).toBe(401);
  });
});

describe("a group's own choices", () => {
  it('are made by managers, and only for a year it plays', async () => {
    const { owner, player, base } = await season();
    const body = { joker: false, season: false };
    expect((await call('PUT', base, { token: player.token, body })).status).toBe(403);
    expect((await call('PUT', base, { body })).status).toBe(401);
    const set = await view(await call('PUT', base, { token: owner.token, body }));
    expect(set.stages[0]?.joker).toBe(false);
    expect(set.info?.season).toBe(false);
    const none = base.replace('2027', '2031');
    expect((await call('PUT', none, { token: owner.token, body })).status).toBe(404);
    for (const bad of [{ joker: true }, { ...body, joker: 1 }, { ...body, more: true }])
      expect((await call('PUT', base, { token: owner.token, body: bad })).status).toBe(400);
  });

  it('keep the jokers as they were once the final has closed; the season may still change', async () => {
    const { owner, base, close } = await season();
    await close('final');
    const put = (joker: boolean, on: boolean) =>
      call('PUT', base, { token: owner.token, body: { joker, season: on } });
    expect((await put(false, true)).status).toBe(409);
    expect((await view(await put(true, false))).info?.season).toBe(false);
  });

  it("stay as they were once the year is over: the final's result is in", async () => {
    const { boss, owner, base, close } = await season();
    const put = (on: boolean) =>
      call('PUT', base, { token: owner.token, body: { joker: true, season: on } });
    await close('semi-1');
    const result = (stage: string, list: string[]) =>
      call('PUT', `/official/2027/${stage}/result`, { token: boss.token, body: { result: list } });
    // A semi's result is not the end of the year.
    await result('semi-1', semi.slice(0, 4));
    expect((await put(false)).status).toBe(200);
    expect((await put(true)).status).toBe(200);
    await close('final');
    expect((await result('final', final)).status).toBe(200);
    const refused = await put(false);
    expect([refused.status, (await refused.json()).code]).toEqual([409, 'year-over']);
    const after = await view(await call('GET', base, { token: owner.token }));
    expect([after.stages[0]?.joker, after.info?.season]).toEqual([true, true]);
  });

  it('are the group\u2019s alone: another group keeps its own', async () => {
    const { owner, base } = await season();
    const other = await create('אחרים', 'דנה');
    const theirs = `/groups/${other.group.id}/years/2027`;
    await call('PUT', theirs, { token: other.token, body: { joker: false, season: false } });
    const ours = await view(await call('GET', base, { token: owner.token }));
    expect([ours.stages[0]?.joker, ours.info?.season]).toEqual([true, true]);
  });
});

describe('a prediction', () => {
  it('is saved by its member, and hidden from the others until the lock', async () => {
    const { owner, player, base, lockAt } = await season();
    const mine = await call('PUT', `${base}/final/entry`, {
      token: player.token,
      body: { order: final, joker: 'austria' },
    });
    const seen = await view(mine);
    expect(seen.stages[0]?.done).toEqual([player.group.me.id]);
    expect(seen.stages[0]?.entries).toEqual([
      { member: player.group.me.id, entry: { order: final, joker: 'austria' } },
    ]);
    const theirs = await view(await call('GET', base, { token: owner.token }));
    expect(theirs.stages[0]?.done).toEqual([player.group.me.id]);
    expect(theirs.stages[0]?.entries).toEqual([]);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(lockAt);
    const after = await view(await call('GET', base, { token: owner.token }));
    expect(after.stages[0]?.locked).toBe(true);
    expect(after.stages[0]?.entries).toHaveLength(1);
  });

  it('can be partial while in progress, and is not done until complete', async () => {
    const { player, base } = await season();
    const seen = await view(
      await call('PUT', `${base}/semi-1/entry`, {
        token: player.token,
        body: { picks: ['belgium'], reserve: null },
      }),
    );
    expect(seen.stages[1]?.done).toEqual([]);
    expect(seen.stages[1]?.entries[0]?.entry).toEqual({ picks: ['belgium'], reserve: null });
  });

  it('is refused after the lock, outside the field, or for a stage not set', async () => {
    const { player, base, lockAt } = await season();
    const outside = await call('PUT', `${base}/final/entry`, {
      token: player.token,
      body: { order: ['sweden'], joker: null },
    });
    expect(outside.status).toBe(400);
    expect(
      (
        await call('PUT', `${base}/semi-2/entry`, {
          token: player.token,
          body: { picks: [], reserve: null },
        })
      ).status,
    ).toBe(404);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(lockAt);
    const late = await call('PUT', `${base}/final/entry`, {
      token: player.token,
      body: { order: final, joker: null },
    });
    expect(late.status).toBe(409);
    expect(await late.json()).toMatchObject({ code: 'locked' });
  });

  it('keeps what still fits when the countries change before the lock', async () => {
    const { boss, player, base, lockAt } = await season();
    await call('PUT', `${base}/final/entry`, {
      token: player.token,
      body: { order: final, joker: 'albania' },
    });
    await publishYear(boss.token, 2027, [
      { stage: 'final', countries: ['armenia', 'austria', 'sweden'], lockAt },
    ]);
    const mine = await view(await call('GET', base, { token: player.token }));
    expect(mine.stages[0]?.done).toEqual([]);
    expect(mine.stages[0]?.entries[0]?.entry).toEqual({
      order: ['armenia', 'austria'],
      joker: null,
    });
  });

  it('stays open until the admin closes the stage, in every group at once', async () => {
    const { player, base, close } = await season();
    await close('final');
    expect((await view(await call('GET', base, { token: player.token }))).stages[0]?.locked).toBe(
      true,
    );
    const late = await call('PUT', `${base}/final/entry`, {
      token: player.token,
      body: { order: final, joker: null },
    });
    expect(late.status).toBe(409);
  });
});

describe('everything of a group at once', () => {
  it('holds its members, each with a colour of their own, and every year, newest first', async () => {
    const { boss, owner, player, lockAt } = await season();
    const g = `/groups/${owner.group.id}`;
    await publishYear(boss.token, 2030, [{ stage: 'final', countries: final, lockAt }]);
    const answer = await call('GET', `${g}/games`, { token: player.token });
    const games = parseGroupGames(await answer.json());
    expect(games?.years.map((y) => y.year)).toEqual([2030, 2027]);
    expect(games?.years[1]?.stages.map((s) => s.stage)).toEqual(['final', 'semi-1']);
    // Two who joined within the same millisecond may be listed either way.
    expect(new Set(games?.group.members.map((m) => m.piece))).toEqual(new Set(['pink', 'cyan']));
  });

  it('is for members only, and hides what others predicted until the stage closes', async () => {
    const { owner, player, base, close } = await season();
    const g = `/groups/${owner.group.id}/games`;
    expect((await call('GET', g)).status).toBe(401);
    const stranger = await create('אחרים', 'דנה');
    expect((await call('GET', g, { token: stranger.token })).status).toBe(401);

    const entry = { order: final, joker: null };
    await call('PUT', `${base}/final/entry`, { token: owner.token, body: entry });
    const seen = async () =>
      parseGroupGames(await (await call('GET', g, { token: player.token })).json())?.years[0]
        ?.stages[0];
    expect(await seen()).toMatchObject({ entries: [], locked: false });
    await close('final');
    expect((await seen())?.entries.map((e) => e.entry)).toEqual([entry]);
  });
});

describe("predictions moved in from a manager's device", () => {
  const entry = (order: string[]) => ({ stage: 'final', entry: { order, joker: null } });

  it('fill in a name the group does not know, which waits for its person', async () => {
    const { owner, player, base, close } = await season();
    const body = { name: 'נועה', entries: [entry(final)] };
    expect((await call('POST', `${base}/entries`, { token: owner.token, body })).status).toBe(200);
    await close('final');
    const games = parseGroupGames(
      await (await call('GET', `/groups/${owner.group.id}/games`, { token: player.token })).json(),
    );
    const noa = games?.group.members.find((m) => m.name === 'נועה');
    expect(noa).toMatchObject({ role: 'member', piece: 'violet' });
    expect(games?.years[0]?.stages[0]?.entries).toEqual([
      { member: noa?.id, entry: { order: final, joker: null } },
    ]);
  });

  it('never change a prediction the group has', async () => {
    const { owner, base, close } = await season();
    const send = (order: string[]) =>
      call('POST', `${base}/entries`, {
        token: owner.token,
        body: { name: 'נועה', entries: [entry(order)] },
      });
    await send(final);
    expect((await send([...final].reverse())).status).toBe(200);
    await close('final');
    const closed = await view(await call('GET', base, { token: owner.token }));
    expect(closed.stages[0]?.entries.map((e) => e.entry)).toEqual([{ order: final, joker: null }]);
  });

  it('are refused for a name its person holds, from a player, and from outside', async () => {
    const { owner, player, base } = await season();
    const send = (token: string | undefined, name: string) =>
      call('POST', `${base}/entries`, {
        ...(token ? { token } : {}),
        body: { name, entries: [entry(final)] },
      });
    const taken = await send(owner.token, 'עדי');
    expect(taken.status).toBe(409);
    expect(await taken.json()).toMatchObject({ code: 'name-taken' });
    expect((await send(player.token, 'נועה')).status).toBe(403);
    expect((await send(undefined, 'נועה')).status).toBe(401);
  });

  it('are checked like any other: the field, the stage, each once, a year that is played', async () => {
    const { owner, base } = await season();
    const send = (body: unknown, at = base) =>
      call('POST', `${at}/entries`, { token: owner.token, body });
    for (const entries of [
      [],
      [entry(['sweden'])],
      [entry(final), entry(final)],
      [{ stage: 'semi-2', entry: { picks: [], reserve: null } }],
      [{ ...entry(final), more: 1 }],
    ])
      expect((await send({ name: 'נועה', entries })).status).toBe(400);
    const good = { name: 'נועה', entries: [entry(final)] };
    expect((await send(good, base.replace('2027', '2031'))).status).toBe(404);
  });
});
