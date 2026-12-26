import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseMe } from '../../shared/accounts';
import { parseGroupGames } from '../../shared/groups';
import { parseOfficial, parseOfficialLog, type OfficialDraft } from '../../shared/official';
import { MAX_YEARS } from '../../shared/years';
import { account, admin, call, create, env, joined, publishYear } from '../test/client';
import { migrate } from '../test/sqlite';

const final = ['albania', 'armenia', 'australia', 'austria'];
const semi = ['belgium', 'croatia', 'cyprus', 'czechia', 'denmark'];
const hour = 60 * 60 * 1000;

afterEach(() => {
  vi.useRealTimers();
});

const details = { hostCountry: 'bulgaria', date: '2027-05-15', runningOrder: ['austria'] };
const countries = [...final, ...semi, 'finland'];
const draftOf = (lockAt = Date.now() + hour): OfficialDraft => ({
  details: { ...details, countries },
  stages: [
    { stage: 'final', countries: final, lockAt },
    { stage: 'semi-1', countries: semi, lockAt: lockAt - 1000 },
  ],
});

async function read(answer: Response) {
  const parsed = parseOfficial(await answer.json());
  if (!parsed) throw new Error('not the official years');
  return parsed;
}

describe("the site's admin", () => {
  it('is the account the secret names, and is told so', async () => {
    const boss = await admin();
    const me = async (token: string) => parseMe(await (await call('GET', '/me', { token })).json());
    expect((await me(boss.token))?.admin).toBe(true);
    expect((await me((await account()).token))?.admin).toBeUndefined();
  });

  it('is nobody without the secret, or with one that is not a code', async () => {
    const boss = await admin();
    for (const secret of [undefined, '', ' ', 'undefined', boss.id]) {
      env.ADMIN_ACCOUNT = secret;
      expect((await call('GET', '/official', { token: boss.token })).status).toBe(403);
    }
  });

  it('is the only one any of these answer: not a group owner, not a visitor', async () => {
    const boss = await admin();
    await publishYear(boss.token, 2027, draftOf().stages);
    const owner = await create();
    const before = await (await call('GET', '/official', { token: boss.token })).json();
    const requests: [string, string, unknown?][] = [
      ['GET', '/official'],
      ['GET', '/official/log'],
      ['PUT', '/official/2027', draftOf()],
      ['DELETE', '/official/2027'],
      ['DELETE', '/official/2027/draft'],
      ['POST', '/official/2027/publish'],
      ['POST', '/official/2027/final/close'],
      ['PUT', '/official/2027/final/result', { result: final }],
    ];
    for (const [method, path, body] of requests) {
      const with_ = body === undefined ? {} : { body };
      expect((await call(method, path, with_)).status, `${method} ${path}`).toBe(401);
      expect((await call(method, path, { token: owner.token, ...with_ })).status).toBe(403);
    }
    const after = await (await call('GET', '/official', { token: boss.token })).json();
    expect({ ...after, groups: 0 }).toEqual({ ...before, groups: 0 });
  });
});

describe('a draft', () => {
  it('is seen by no group until it is published, and then by all', async () => {
    const boss = await admin();
    const owner = await create();
    const years = async () =>
      parseGroupGames(
        await (await call('GET', `/groups/${owner.group.id}/games`, { token: owner.token })).json(),
      )?.years;
    const draft = draftOf();
    const saved = await read(
      await call('PUT', '/official/2027', { token: boss.token, body: draft }),
    );
    expect(saved.groups).toBe(1);
    expect(saved.years).toEqual([{ year: 2027, published: null, draft }]);
    expect(await years()).toEqual([]);
    const live = await read(await call('POST', '/official/2027/publish', { token: boss.token }));
    expect(live.years[0]?.draft).toBeNull();
    expect(live.years[0]?.published?.details).toEqual({ ...details, countries });
    expect((await years())?.[0]?.info).toEqual({ ...details, season: true });
    // The list is the admin's: a group has the countries of its stages.
  });

  it('can be dropped, and leaves what is published as it is', async () => {
    const boss = await admin();
    await publishYear(boss.token, 2027, draftOf().stages);
    await call('PUT', '/official/2027', {
      token: boss.token,
      body: { details, stages: [{ stage: 'final', countries: semi, lockAt: Date.now() + hour }] },
    });
    const left = await read(await call('DELETE', '/official/2027/draft', { token: boss.token }));
    expect(left.years[0]?.draft).toBeNull();
    expect(left.years[0]?.published?.stages.map((s) => s.countries)).toEqual([final, semi]);
    expect((await call('POST', '/official/2027/publish', { token: boss.token })).status).toBe(404);
  });

  it('refuses unknown countries, a day that does not exist, a repeated stage, extra fields', async () => {
    const boss = await admin();
    const good = draftOf();
    const [first] = good.stages;
    for (const body of [
      { ...good, more: 1 },
      { ...good, details: { ...details, date: '2027-02-30' } },
      { ...good, details: { ...details, hostCountry: 'atlantis' } },
      { ...good, details: { ...details, runningOrder: ['austria', 'austria'] } },
      { ...good, details: { ...good.details, countries: ['atlantis'] } },
      // A stage takes its countries from those of the year.
      { ...good, details: { ...good.details, countries: final } },
      { ...good, stages: [first, first] },
      { ...good, stages: [{ ...first, countries: ['albania', 'atlantis'] }] },
      { ...good, stages: [{ ...first, joker: true }] },
    ])
      expect((await call('PUT', '/official/2027', { token: boss.token, body })).status).toBe(400);
    expect((await call('PUT', '/official/1900', { token: boss.token, body: good })).status).toBe(
      404,
    );
  });

  it('without a stage is not published, and the years are capped', async () => {
    const boss = await admin();
    const put = (year: number, stages = draftOf().stages) =>
      call('PUT', `/official/${year}`, { token: boss.token, body: { details, stages } });
    await put(2027, []);
    expect((await call('POST', '/official/2027/publish', { token: boss.token })).status).toBe(400);
    for (let year = 1960; year < 1960 + MAX_YEARS - 1; year++)
      expect((await put(year)).status).toBe(200);
    expect((await put(2028)).status).toBe(409);
  });
});

describe('a published year', () => {
  it('keeps a closed stage exactly as it was: countries, moment and result', async () => {
    const boss = await admin();
    const lockAt = Date.now() + hour;
    const { stages } = draftOf(lockAt);
    await publishYear(boss.token, 2027, stages);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(lockAt - 500);
    await call('PUT', '/official/2027/semi-1/result', {
      token: boss.token,
      body: { result: semi.slice(0, 4) },
    });
    const send = async (next: OfficialDraft['stages']) => {
      await call('PUT', '/official/2027', { token: boss.token, body: { details, stages: next } });
      return call('POST', '/official/2027/publish', { token: boss.token });
    };
    const [last, first] = stages;
    if (!last || !first) throw new Error('no stages');
    expect((await send([last])).status).toBe(409);
    expect((await send([last, { ...first, countries: semi.slice(1) }])).status).toBe(409);
    const kept = await read(
      await send([
        { ...last, countries: [...final, 'sweden'] },
        { ...first, lockAt: lockAt + hour },
      ]),
    );
    expect(kept.years[0]?.published?.stages).toEqual([
      { ...last, countries: [...final, 'sweden'], locked: false, result: null },
      { ...first, locked: true, result: semi.slice(0, 4) },
    ]);
  });

  it('takes a result once the stage has closed, whole, and shows it in every group', async () => {
    const boss = await admin();
    const groups = [await create('א', 'מתן'), await create('ב', 'דנה')];
    await publishYear(boss.token, 2027, draftOf().stages);
    const put = (stage: string, result: unknown) =>
      call('PUT', `/official/2027/${stage}/result`, { token: boss.token, body: { result } });
    const early = await put('final', final);
    expect(early.status).toBe(409);
    expect(await early.json()).toMatchObject({ code: 'not-closed' });
    for (const stage of ['final', 'semi-1'])
      expect(
        (await call('POST', `/official/2027/${stage}/close`, { token: boss.token })).status,
      ).toBe(200);
    expect((await put('final', final.slice(1))).status).toBe(400);
    expect((await put('final', [...final.slice(1), 'sweden'])).status).toBe(400);
    expect((await put('semi-1', semi.slice(0, 3))).status).toBe(400);
    expect((await put('semi-2', semi)).status).toBe(404);
    expect((await put('final', [...final].reverse())).status).toBe(200);
    const seen = () =>
      Promise.all(
        groups.map(async ({ group, token }) => {
          const answer = await call('GET', `/groups/${group.id}/games`, { token });
          return parseGroupGames(await answer.json())?.years[0]?.stages[0]?.result;
        }),
      );
    expect(await seen()).toEqual([[...final].reverse(), [...final].reverse()]);
    await put('final', null);
    expect(await seen()).toEqual([null, null]);
  });

  it('takes no draft, no publishing and no withdrawal once it is over', async () => {
    const boss = await admin();
    const token = boss.token;
    await publishYear(token, 2027, draftOf().stages);
    // Saved before the end, and not published in time.
    expect((await call('PUT', '/official/2027', { token, body: draftOf() })).status).toBe(200);
    await call('POST', '/official/2027/final/close', { token });
    await call('PUT', '/official/2027/final/result', { token, body: { result: final } });
    const before = (await read(await call('GET', '/official', { token }))).years[0]?.published;
    const refused = [
      await call('PUT', '/official/2027', { token, body: draftOf() }),
      await call('POST', '/official/2027/publish', { token }),
      await call('DELETE', '/official/2027', { token }),
    ];
    for (const answer of refused)
      expect([answer.status, (await answer.json()).code]).toEqual([409, 'year-over']);
    const now = (await read(await call('GET', '/official', { token }))).years[0]?.published;
    expect(now).toEqual(before);
  });

  it('can be taken back only while nobody has predicted it', async () => {
    const boss = await admin();
    const owner = await create();
    await publishYear(boss.token, 2027, draftOf().stages);
    await publishYear(boss.token, 2072, draftOf().stages);
    await call('PUT', `/groups/${owner.group.id}/years/2027/final/entry`, {
      token: owner.token,
      body: { order: ['austria'], joker: null },
    });
    const used = await call('DELETE', '/official/2027', { token: boss.token });
    expect(used.status).toBe(409);
    expect(await used.json()).toMatchObject({ code: 'in-use' });
    const left = await read(await call('DELETE', '/official/2072', { token: boss.token }));
    expect(left.years.map((y) => y.year)).toEqual([2027]);
  });

  it('leaves a line in the log for everything done to it', async () => {
    const boss = await admin();
    await publishYear(boss.token, 2027, draftOf().stages);
    await call('POST', '/official/2027/final/close', { token: boss.token });
    const lines = parseOfficialLog(
      await (await call('GET', '/official/log', { token: boss.token })).json(),
    );
    expect(lines?.map((l) => [l.action, l.subject])).toEqual([
      ['stage.close', '2027 final'],
      ['year.publish', '2027'],
      ['draft.save', '2027'],
    ]);
  });
});

/**
 * The migration of a live database (the owner: "make sure what we have is kept"): the archive
 * group as 0.9.0 left it, and a later group with a year of its own.
 */
describe('moving to official years', () => {
  const old = () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    migrate(db, 0, 6);
    db.exec(readFileSync(new URL('../test/archive-0.9.0.sql', import.meta.url), 'utf8'));
    return db;
  };
  const rows = (db: DatabaseSync, query: string) => db.prepare(query).all();

  it('keeps every prediction, member, country, date and result, to the letter', () => {
    const db = old();
    const asked = {
      // By name: later columns are added empty.
      groups: 'SELECT id, name, invite_hash, created_at FROM groups',
      members: 'SELECT * FROM members ORDER BY id',
      entries: 'SELECT * FROM entries ORDER BY year, stage, member_id',
      stages: 'SELECT * FROM stages ORDER BY year, stage',
      years: 'SELECT * FROM years ORDER BY year',
    };
    const all = () => Object.fromEntries(Object.entries(asked).map(([k, q]) => [k, rows(db, q)]));
    const before = all();
    expect([before.stages?.length, before.entries?.length]).toEqual([8, 16]);
    migrate(db, 7);
    expect(all()).toEqual(before);
    const plain = 'group_id, year, stage, member_id, body, updated_at';
    expect(rows(db, `SELECT ${plain} FROM predictions ORDER BY year, stage, member_id`)).toEqual(
      rows(db, `SELECT ${plain} FROM entries ORDER BY year, stage, member_id`),
    );
    expect(
      rows(db, 'SELECT year, stage, countries, lock_at, result FROM official_stages ORDER BY 1, 2'),
    ).toEqual(rows(db, 'SELECT year, stage, countries, lock_at, result FROM stages ORDER BY 1, 2'));
    expect(
      rows(
        db,
        `SELECT o.year, o.host_country, o.final_date, o.running_order, g.season
         FROM official_years o JOIN group_years g ON g.year = o.year ORDER BY 1`,
      ),
    ).toEqual(
      rows(
        db,
        'SELECT year, host_country, final_date, running_order, season FROM years ORDER BY 1',
      ),
    );
  });

  it('gives every group its years, the oldest group\u2019s when they differ', () => {
    const db = old();
    db.exec(`
      INSERT INTO groups (id, name, invite_hash, created_at) VALUES ('later', 'later', 'x', 9e12);
      INSERT INTO stages (group_id, year, stage, countries, lock_at, joker) VALUES
        ('later', 2026, 'final', '["albania","austria"]', 5, 1),
        ('later', 2027, 'final', '["albania","austria"]', 5, 1);`);
    migrate(db, 7);
    const years = rows(db, 'SELECT year FROM official_years ORDER BY year').map((r) => r.year);
    expect(years).toEqual([2024, 2025, 2026, 2027]);
    expect(
      rows(db, "SELECT countries FROM official_stages WHERE year = 2026 AND stage = 'final'"),
    ).toEqual(
      rows(
        db,
        "SELECT countries FROM stages WHERE year = 2026 AND stage = 'final' AND group_id != 'later'",
      ),
    );
    expect(rows(db, "SELECT year, joker FROM group_years WHERE group_id = 'later'")).toEqual([
      { year: 2026, joker: 1 },
      { year: 2027, joker: 1 },
    ]);
  });
});

describe('a prediction made before the countries changed', () => {
  it('is read as the stage stands now, and comes back whole if the change is undone', async () => {
    const boss = await admin();
    const owner = await create();
    const player = await joined(owner.group.id, owner.invite, 'עדי');
    const { stages } = draftOf();
    await publishYear(boss.token, 2027, stages);
    const path = `/groups/${owner.group.id}/years/2027/final/entry`;
    await call('PUT', path, { token: player.token, body: { order: final, joker: null } });
    const order = async () => {
      const answer = await call('GET', `/groups/${owner.group.id}/games`, { token: player.token });
      return parseGroupGames(await answer.json())?.years[0]?.stages[0]?.entries[0]?.entry;
    };
    await publishYear(
      boss.token,
      2027,
      stages.map((s) => (s.stage === 'final' ? { ...s, countries: final.slice(1) } : s)),
    );
    expect(await order()).toEqual({ order: final.slice(1), joker: null });
    await publishYear(boss.token, 2027, stages);
    expect(await order()).toEqual({ order: final, joker: null });
  });
});
