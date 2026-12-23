import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseGroupGames } from '../../shared/groups';
import { MAX_GROUP_YEARS, parseYears, parseYearView, type YearView } from '../../shared/years';
import { call, create, joined } from '../test/client';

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

/** A group with a manager and a player, and 2027's final and first semi set, an hour away. */
async function season() {
  const owner = await create();
  const player = await joined(owner.group.id, owner.invite, 'עדי');
  const lockAt = Date.now() + 60 * 60 * 1000;
  const base = `/groups/${owner.group.id}/years/2027`;
  const set = await call('PUT', `${base}/final`, {
    token: owner.token,
    body: { countries: final, lockAt, joker: true },
  });
  expect(set.status).toBe(200);
  expect(
    (
      await call('PUT', `${base}/semi-1`, {
        token: owner.token,
        body: { countries: semi, lockAt: lockAt - 1000, joker: false },
      })
    ).status,
  ).toBe(200);
  return { owner, player, lockAt, base };
}

describe("a group's years", () => {
  it('are set by managers only', async () => {
    const { player, base } = await season();
    const tried = await call('PUT', `${base}/semi-2`, {
      token: player.token,
      body: { countries: semi, lockAt: Date.now() + 1000, joker: false },
    });
    expect(tried.status).toBe(403);
    expect((await call('DELETE', `${base}/semi-1`, { token: player.token })).status).toBe(403);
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

  it('refuse a stage that is not one, a year out of range and a bad setup', async () => {
    const { owner } = await season();
    const g = `/groups/${owner.group.id}/years`;
    const body = { countries: final, lockAt: Date.now() + 1000, joker: false };
    expect((await call('PUT', `${g}/2027/semi-3`, { token: owner.token, body })).status).toBe(404);
    expect((await call('PUT', `${g}/1900/final`, { token: owner.token, body })).status).toBe(404);
    const bad = { ...body, countries: ['albania', 'atlantis'] };
    expect((await call('PUT', `${g}/2027/final`, { token: owner.token, body: bad })).status).toBe(
      400,
    );
  });

  it('keep at most the limit of years', async () => {
    const { owner } = await season();
    const body = { countries: final, lockAt: Date.now() + 1000, joker: false };
    for (let year = 1990; year < 1990 + MAX_GROUP_YEARS - 1; year++)
      expect(
        (
          await call('PUT', `/groups/${owner.group.id}/years/${year}/final`, {
            token: owner.token,
            body,
          })
        ).status,
      ).toBe(200);
    const over = await call('PUT', `/groups/${owner.group.id}/years/2099/final`, {
      token: owner.token,
      body,
    });
    expect(over.status).toBe(409);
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
    const { owner, player, base, lockAt } = await season();
    await call('PUT', `${base}/final/entry`, {
      token: player.token,
      body: { order: final, joker: 'albania' },
    });
    const changed = await view(
      await call('PUT', `${base}/final`, {
        token: owner.token,
        body: { countries: ['armenia', 'austria', 'sweden'], lockAt, joker: true },
      }),
    );
    expect(changed.stages[0]?.done).toEqual([]);
    const mine = await view(await call('GET', base, { token: player.token }));
    expect(mine.stages[0]?.entries[0]?.entry).toEqual({
      order: ['armenia', 'austria'],
      joker: null,
    });
  });

  it("keeps a locked stage's countries, though its lock may move", async () => {
    const { owner, base, lockAt } = await season();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(lockAt);
    const moved = await call('PUT', `${base}/final`, {
      token: owner.token,
      body: { countries: final, lockAt: lockAt + 1000, joker: true },
    });
    expect(moved.status).toBe(200);
    vi.setSystemTime(lockAt + 1000);
    const changed = await call('PUT', `${base}/final`, {
      token: owner.token,
      body: { countries: final.slice(1), lockAt, joker: true },
    });
    expect(changed.status).toBe(409);
  });

  it('stays open until a manager closes the stage, which only managers can do', async () => {
    const { owner, player, base } = await season();
    expect((await call('POST', `${base}/final/close`, { token: player.token })).status).toBe(403);
    const closed = await view(await call('POST', `${base}/final/close`, { token: owner.token }));
    expect(closed.stages[0]?.locked).toBe(true);
    const late = await call('PUT', `${base}/final/entry`, {
      token: player.token,
      body: { order: final, joker: null },
    });
    expect(late.status).toBe(409);
    expect((await call('POST', `${base}/semi-2/close`, { token: owner.token })).status).toBe(404);
  });

  it('goes with the stage when a manager removes it', async () => {
    const { owner, player, base } = await season();
    await call('PUT', `${base}/semi-1/entry`, {
      token: player.token,
      body: { picks: ['belgium'], reserve: null },
    });
    const left = await view(await call('DELETE', `${base}/semi-1`, { token: owner.token }));
    expect(left.stages.map((s) => s.stage)).toEqual(['final']);
  });
});

describe('the official result', () => {
  it('is entered by a manager once the stage has closed, and seen by everyone', async () => {
    const { owner, player, base } = await season();
    const early = await call('PUT', `${base}/final/result`, {
      token: owner.token,
      body: { result: final },
    });
    expect(early.status).toBe(409);
    expect(await early.json()).toMatchObject({ code: 'not-closed' });
    await call('POST', `${base}/final/close`, { token: owner.token });
    expect(
      (await call('PUT', `${base}/final/result`, { token: player.token, body: { result: final } }))
        .status,
    ).toBe(403);
    const set = await view(
      await call('PUT', `${base}/final/result`, { token: owner.token, body: { result: final } }),
    );
    expect(set.stages[0]?.result).toEqual(final);
    const seen = await view(await call('GET', base, { token: player.token }));
    expect(seen.stages[0]?.result).toEqual(final);
  });

  it("is whole: the final's every country, a semi's qualifiers; null takes it back", async () => {
    const { owner, base } = await season();
    await call('POST', `${base}/final/close`, { token: owner.token });
    await call('POST', `${base}/semi-1/close`, { token: owner.token });
    const put = (stage: string, result: unknown) =>
      call('PUT', `${base}/${stage}/result`, { token: owner.token, body: { result } });
    expect((await put('final', final.slice(1))).status).toBe(400);
    expect((await put('final', [...final.slice(1), 'sweden'])).status).toBe(400);
    expect((await put('semi-1', semi.slice(0, 3))).status).toBe(400);
    const semiSet = await view(await put('semi-1', semi.slice(0, 4)));
    expect(semiSet.stages[1]?.result).toEqual(semi.slice(0, 4));
    const cleared = await view(await put('semi-1', null));
    expect(cleared.stages[1]?.result).toBeNull();
  });
});

describe('everything of a group at once', () => {
  it('holds its members, each with a colour of their own, and every year, newest first', async () => {
    const { owner, player } = await season();
    const g = `/groups/${owner.group.id}`;
    await call('PUT', `${g}/years/2030/final`, {
      token: owner.token,
      body: { countries: final, lockAt: Date.now() + 1000, joker: false },
    });
    const answer = await call('GET', `${g}/games`, { token: player.token });
    const games = parseGroupGames(await answer.json());
    expect(games?.years.map((y) => y.year)).toEqual([2030, 2027]);
    expect(games?.years[1]?.stages.map((s) => s.stage)).toEqual(['final', 'semi-1']);
    expect(games?.group.members.map((m) => m.piece)).toEqual(['pink', 'cyan']);
  });

  it('is for members only, and hides what others predicted until the stage closes', async () => {
    const { owner, player, base } = await season();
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
    await call('POST', `${base}/final/close`, { token: owner.token });
    expect((await seen())?.entries.map((e) => e.entry)).toEqual([entry]);
  });
});

describe("a year's details", () => {
  const info = {
    hostCountry: 'austria',
    date: '2027-05-15',
    season: true,
    runningOrder: ['austria', 'albania'],
  };

  it('are set by managers, on a year the group plays', async () => {
    const { owner, player, base } = await season();
    expect((await call('PUT', base, { token: player.token, body: info })).status).toBe(403);
    expect((await call('PUT', base, { body: info })).status).toBe(401);
    const set = await view(await call('PUT', base, { token: owner.token, body: info }));
    expect(set.info).toEqual(info);
    expect((await view(await call('GET', base, { token: player.token }))).info).toEqual(info);
    const none = base.replace('2027', '2031');
    expect((await call('PUT', none, { token: owner.token, body: info })).status).toBe(404);
  });

  it('refuse a day that does not exist, an unknown country and an unknown field', async () => {
    const { owner, base } = await season();
    for (const bad of [
      { ...info, date: '2027-02-30' },
      { ...info, hostCountry: 'atlantis' },
      { ...info, runningOrder: ['albania', 'albania'] },
      { ...info, season: 1 },
      { ...info, more: true },
    ])
      expect((await call('PUT', base, { token: owner.token, body: bad })).status).toBe(400);
  });
});

describe("predictions moved in from a manager's device", () => {
  const entry = (order: string[]) => ({ stage: 'final', entry: { order, joker: null } });

  it('fill in a name the group does not know, which waits for its person', async () => {
    const { owner, player, base } = await season();
    const body = { name: 'נועה', entries: [entry(final)] };
    expect((await call('POST', `${base}/entries`, { token: owner.token, body })).status).toBe(200);
    await call('POST', `${base}/final/close`, { token: owner.token });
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
    const { owner, base } = await season();
    const send = (order: string[]) =>
      call('POST', `${base}/entries`, {
        token: owner.token,
        body: { name: 'נועה', entries: [entry(order)] },
      });
    await send(final);
    expect((await send([...final].reverse())).status).toBe(200);
    const closed = await view(await call('POST', `${base}/final/close`, { token: owner.token }));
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
