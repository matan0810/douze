import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseAudit, parseGroupView } from '../../shared/groups';
import { parseMe } from '../../shared/accounts';
import { parseOfficialLog } from '../../shared/official';
import { parseNews, parseOverview, type Brake } from '../../shared/site';
import { isCompleteEntry, type Entry, type Stage } from '../../shared/years';
import { account, admin, call, create, env, joined, publishYear } from '../test/client';
import { cleanUp } from './cleanup';

const hour = 60 * 60 * 1000;
const field = ['albania', 'armenia', 'australia', 'austria'];
const inAnHour = () => Date.now() + hour;

afterEach(() => {
  vi.useRealTimers();
});

async function overview(answer: Response) {
  expect(answer.status).toBe(200);
  const parsed = parseOverview(await answer.json());
  if (!parsed) throw new Error('not an overview');
  return parsed;
}
const news = async () => parseNews(await (await call('GET', '/site')).json());
const codeOf = async (token: string) =>
  parseMe(await (await call('GET', '/me', { token })).json())?.code ?? '';

describe('the site as a whole', () => {
  it("answers the admin alone: not a visitor, not a group's owner", async () => {
    const boss = await admin();
    await publishYear(boss.token, 2027, [{ stage: 'final', countries: field, lockAt: inAnHour() }]);
    const owner = await create();
    const code = await codeOf(owner.token);
    const requests: [string, string, unknown?][] = [
      ['GET', '/admin'],
      ['PUT', '/admin/message', { he: 'שלום', en: null, until: inAnHour() }],
      ['DELETE', '/admin/message'],
      ['PUT', '/admin/song', { year: 2027, country: 'albania' }],
      ['PUT', '/admin/pause', { what: 'groups', paused: true }],
      ['POST', '/admin/owner', { group: owner.group.id, code }],
    ];
    for (const [method, path, body] of requests) {
      const with_ = body === undefined ? {} : { body };
      expect((await call(method, path, with_)).status, `${method} ${path}`).toBe(401);
      expect((await call(method, path, { token: owner.token, ...with_ })).status).toBe(403);
    }
    expect(await news()).toEqual({ message: null, song: null });
  });

  it('is counted in numbers, with no name and no prediction', async () => {
    const boss = await admin();
    const lockAt = inAnHour();
    const semi = [...field, 'belgium'];
    await publishYear(boss.token, 2027, [
      { stage: 'final', countries: field, lockAt },
      { stage: 'semi-1', countries: semi, lockAt },
    ]);
    const owner = await create('סודי', 'מתן');
    const ori = await joined(owner.group.id, owner.invite, 'אורי');
    await create('אחרת');
    const entries: [string, Stage, Entry][] = [
      [owner.token, 'final', { order: field, joker: null }],
      [ori.token, 'final', { order: field.slice(1), joker: null }],
      [owner.token, 'semi-1', { picks: semi.slice(1), reserve: 'albania' }],
      [ori.token, 'semi-1', { picks: semi.slice(1), reserve: null }],
    ];
    for (const [token, stage, body] of entries) {
      const path = `/groups/${owner.group.id}/years/2027/${stage}/entry`;
      expect((await call('PUT', path, { token, body })).status).toBe(200);
    }
    const answer = await call('GET', '/admin', { token: boss.token });
    const raw = await answer.clone().text();
    expect(raw).not.toMatch(/מתן|אורי|סודי|albania/);
    const seen = await overview(answer);
    expect(seen).toMatchObject({ groups: 2, accounts: 4 });
    // The database counts what `isCompleteEntry` calls finished.
    const finished = (stage: Stage, countries: string[]) =>
      entries.filter(([, s, entry]) => s === stage && isCompleteEntry(entry, countries)).length;
    expect(seen.year).toEqual({
      year: 2027,
      groups: 1,
      finished: [
        { stage: 'semi-1', n: finished('semi-1', semi) },
        { stage: 'final', n: finished('final', field) },
      ],
    });
    expect(finished('final', field)).toBe(1);
  });

  it('says what it runs, and which failures it had, by shape and kind alone', async () => {
    const boss = await admin();
    env.VERSION = '1.2.3';
    env.DEPLOYED_AT = '1800000000000';
    const owner = await create();
    env.DB.raw.exec("PRAGMA ignore_check_constraints = ON; UPDATE members SET role = 'king'");
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (let i = 0; i < 2; i++)
      expect((await call('GET', `/groups/${owner.group.id}`, { token: owner.token })).status).toBe(
        500,
      );
    const seen = await overview(await call('GET', '/admin', { token: boss.token }));
    expect(seen).toMatchObject({ version: '1.2.3', deployedAt: 1_800_000_000_000 });
    expect(seen.errors).toMatchObject([
      { path: 'GET /groups/:id', kind: 'Bad stored data', count: 2 },
    ]);
    // A refusal is an answer, not a failure.
    await call('GET', '/me');
    expect(
      (await overview(await call('GET', '/admin', { token: boss.token }))).errors,
    ).toHaveLength(1);
    await cleanUp(env, Date.now() + 366 * 24 * hour);
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM server_errors').get()?.n).toBe(0);
  });
});

describe('a message to everyone', () => {
  it('is on the site until its time, for anyone', async () => {
    const { token } = await admin();
    const until = inAnHour();
    const body = { he: ' הגמר  הערב ', en: 'The final is tonight', until };
    await overview(await call('PUT', '/admin/message', { token, body }));
    const message = { he: 'הגמר הערב', en: 'The final is tonight', until };
    expect(await news()).toEqual({ message, song: null });
    vi.useFakeTimers({ now: until + 1 });
    expect((await news())?.message).toBeNull();
  });

  it('can be taken down, and has to be short and end soon', async () => {
    const { token } = await admin();
    const put = (body: unknown) => call('PUT', '/admin/message', { token, body });
    const good = { he: 'שלום', en: null, until: inAnHour() };
    for (const bad of [
      { ...good, he: ' ' },
      { ...good, he: 'א'.repeat(300) },
      { ...good, until: Date.now() - 1 },
      { ...good, until: Date.now() + 61 * 24 * hour },
      { ...good, link: 'https://example.com' },
    ])
      expect((await put(bad)).status).toBe(400);
    await put(good);
    await call('DELETE', '/admin/message', { token });
    expect((await news())?.message).toBeNull();
  });
});

describe('the song on stage', () => {
  it('is told to everyone, and is over when the admin says or after an hour', async () => {
    const { token } = await admin();
    await publishYear(token, 2027, [
      { stage: 'final', countries: field, lockAt: Date.now() + 5 * hour },
    ]);
    const put = (country: string | null) =>
      call('PUT', '/admin/song', { token, body: { year: 2027, country } });
    await put('albania');
    await overview(await put('armenia'));
    expect((await news())?.song).toEqual({ year: 2027, country: 'armenia' });
    await put(null);
    expect((await news())?.song).toBeNull();
    // The log has the start and the end, not every song.
    const log = parseOfficialLog(await (await call('GET', '/official/log', { token })).json());
    expect(log?.map((e) => e.action).slice(0, 2)).toEqual(['songs.end', 'songs.start']);
    await put('albania');
    vi.useFakeTimers({ now: Date.now() + hour + 1 });
    expect((await news())?.song).toBeNull();
  });

  it('is a finalist of a published year whose predictions are open', async () => {
    const { token } = await admin();
    const put = (year: number, country: string) =>
      call('PUT', '/admin/song', { token, body: { year, country } });
    expect((await put(2027, 'albania')).status).toBe(404);
    await publishYear(token, 2027, [{ stage: 'final', countries: field, lockAt: inAnHour() }]);
    expect((await put(2027, 'sweden')).status).toBe(400);
    await call('POST', '/official/2027/final/close', { token });
    expect((await put(2027, 'albania')).status).toBe(409);
  });
});

describe('the brakes', () => {
  const pause = (token: string, what: Brake, paused: boolean) =>
    call('PUT', '/admin/pause', { token, body: { what, paused } });

  it('stop new groups and leave those there are alone, until let go', async () => {
    const boss = await admin();
    const owner = await create();
    expect((await overview(await pause(boss.token, 'groups', true))).paused).toEqual({
      groups: true,
      signIn: false,
    });
    const who = await account();
    const open = () =>
      call('POST', '/groups', { token: who.token, body: { group: 'חדשה', me: 'דנה' } });
    const refused = await open();
    expect(refused.status).toBe(503);
    expect(await refused.json()).toMatchObject({ code: 'paused' });
    expect((await call('GET', `/groups/${owner.group.id}`, { token: owner.token })).status).toBe(
      200,
    );
    // The schedule clears what has a time; a pause has none.
    await cleanUp(env);
    expect((await open()).status).toBe(503);
    await pause(boss.token, 'groups', false);
    expect((await open()).status).toBe(201);
  });
});

describe('a group that lost its owner', () => {
  it('goes to the member whose code is given, and the old owner stays a player', async () => {
    const boss = await admin();
    const { group, invite, token } = await create('החברים', 'מתן');
    const ori = await joined(group.id, invite, 'אורי');
    const stranger = await account();
    const give = async (who: string) =>
      call('POST', '/admin/owner', {
        token: boss.token,
        body: { group: group.id, code: await codeOf(who) },
      });
    expect((await give(stranger.token)).status).toBe(404);
    expect((await give(ori.token)).status).toBe(200);
    const seen = parseGroupView(
      await (await call('GET', `/groups/${group.id}`, { token: ori.token })).json(),
    );
    expect(seen?.members.map((m) => [m.name, m.role])).toEqual([
      ['מתן', 'member'],
      ['אורי', 'owner'],
    ]);
    // The group is told in its own log; the old owner can no longer read it.
    const log = await call('GET', `/groups/${group.id}/audit`, { token: ori.token });
    expect(parseAudit(await log.json())?.[0]).toMatchObject({
      actor: null,
      action: 'owner.change',
      subject: 'אורי',
    });
    expect((await call('GET', `/groups/${group.id}/audit`, { token })).status).toBe(403);
  });
});
