import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLAPS_AT_ONCE, CLAPS_MAX, CLAPS_MS, parseApplause, parseClaps } from '../../shared/claps';
import { newId } from '../../shared/ids';
import { cleanUp } from './cleanup';
import { account, admin, call, create, env, joined, publishYear } from '../test/client';

const final = ['albania', 'armenia', 'australia', 'austria'];

/** A group of two whose final is over, or still waits for its result. */
async function evening(over = true) {
  const boss = await admin();
  const owner = await create();
  const player = await joined(owner.group.id, owner.invite, 'עדי');
  await publishYear(boss.token, 2027, [
    { stage: 'final', countries: final, lockAt: Date.now() + 60_000 },
  ]);
  if (over) {
    await call('POST', '/official/2027/final/close', { token: boss.token });
    const set = await call('PUT', '/official/2027/final/result', {
      token: boss.token,
      body: { result: final },
    });
    expect(set.status).toBe(200);
  }
  const path = `/groups/${owner.group.id}/years/2027/claps`;
  const clap = (token: string | undefined, to: unknown, n: unknown) =>
    call('POST', path, { ...(token ? { token } : {}), body: { to, n } });
  const read = async (token: string) =>
    parseClaps(await (await call('GET', path, { token })).json());
  return { owner, player, me: owner.group.me.id, them: player.group.me.id, path, clap, read };
}

describe('applause', () => {
  afterEach(() => void vi.useRealTimers());
  let e: Awaited<ReturnType<typeof evening>>;
  beforeEach(async () => {
    e = await evening();
  });

  it('adds up from everyone in the group, and everyone reads the same', async () => {
    expect(await e.read(e.owner.token)).toEqual(new Map());
    expect((await e.clap(e.owner.token, [e.them], 3)).status).toBe(200);
    const answer = parseClaps(await (await e.clap(e.player.token, [e.them, e.me], 2)).json());
    const all = new Map([
      [e.them, 5],
      [e.me, 2],
    ]);
    expect(answer).toEqual(all);
    expect(await e.read(e.owner.token)).toEqual(all);
  });

  it('is for the group alone: a stranger neither claps nor reads', async () => {
    const stranger = await account();
    const other = await create('אחרים', 'דנה');
    for (const token of [undefined, stranger.token, other.token]) {
      expect((await e.clap(token, [e.me], 1)).status).toBe(401);
      expect((await call('GET', e.path, token ? { token } : {})).status).toBe(401);
    }
    // Nor does it reach someone of another group.
    await e.clap(e.owner.token, [other.group.me.id, newId()], 1);
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM claps').get()).toEqual({ n: 0 });
  });

  it('is refused when it is not a few claps for people', async () => {
    for (const [to, n] of [
      [[], 1],
      [['x'], 1],
      [[e.me, e.me], 1],
      [e.me, 1],
      [[e.me], 0],
      [[e.me], 1.5],
      [[e.me], CLAPS_AT_ONCE + 1],
    ])
      expect((await e.clap(e.owner.token, to, n)).status).toBe(400);
    expect(parseApplause({ to: [e.me], n: 1, by: e.me })).toBeUndefined();
  });

  it('stands still at its highest', async () => {
    env.DB.raw
      .prepare('INSERT INTO claps (group_id, year, member_id, n, until) VALUES (?, 2027, ?, ?, ?)')
      .run(e.owner.group.id, e.me, CLAPS_MAX - 1, Date.now() + CLAPS_MS);
    await e.clap(e.player.token, [e.me], 5);
    expect(await e.read(e.owner.token)).toEqual(new Map([[e.me, CLAPS_MAX]]));
  });

  it('lasts while people clap, and is forgotten soon after', async () => {
    const start = Date.now();
    const at = (ms: number) => vi.useFakeTimers({ now: start + ms, toFake: ['Date'] });
    await e.clap(e.owner.token, [e.me], 3);
    at(CLAPS_MS - 1000);
    await e.clap(e.owner.token, [e.me], 2);
    at(CLAPS_MS + 1000);
    expect(await e.read(e.owner.token)).toEqual(new Map([[e.me, 5]]));
    // Over: whoever watches later starts from none, even before the clean-up.
    at(3 * CLAPS_MS);
    expect(await e.read(e.owner.token)).toEqual(new Map());
    await e.clap(e.owner.token, [e.me], 1);
    expect(await e.read(e.owner.token)).toEqual(new Map([[e.me, 1]]));
    await cleanUp(env, start + 5 * CLAPS_MS);
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM claps').get()).toEqual({ n: 0 });
  });

  it('goes with the account it was for', async () => {
    await e.clap(e.owner.token, [e.them], 3);
    expect((await call('DELETE', '/me', { token: e.player.token })).status).toBe(204);
    expect(await e.read(e.owner.token)).toEqual(new Map());
  });
});

it('waits for the result: before it there is no ceremony to clap at', async () => {
  const e = await evening(false);
  expect((await e.clap(e.owner.token, [e.me], 1)).status).toBe(404);
});
