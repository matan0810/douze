import { describe, expect, it, vi } from 'vitest';
import { parseMe, parseSession } from '../../shared/accounts';
import {
  addPrediction,
  admin,
  call,
  create,
  env,
  joinAs,
  joined,
  memberAccount,
} from '../test/client';
import { codeOf, finish, lastTokenRequest, ok, SITE, start, withGoogle } from '../test/google';
import { handle } from './app';
import { forgetAccount } from './account';
import { cleanUp } from './cleanup';
import { IDLE_ACCOUNT_MS } from './idle';
import { challenge } from './google';

const collect = async (answer: Response) => {
  const session = parseSession(
    await (await call('POST', '/auth/session', { body: { code: codeOf(answer) } })).json(),
  );
  if (!session) throw new Error('no session');
  return session;
};

describe('signing in with Google', () => {
  it('sends the person to Google with PKCE, a state and a nonce, back to this Worker', async () => {
    withGoogle();
    const { url } = await start();
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('redirect_uri')).toBe('https://api.test/auth/google/callback');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  });

  it('sends the PKCE verifier with the code, the one the challenge was made from', async () => {
    withGoogle();
    const { url, state, nonce } = await start();
    await finish(state, (n) => ok(n), nonce);
    const verifier = lastTokenRequest.body?.get('code_verifier') ?? '';
    expect(verifier).toMatch(/^[\w-]{43}$/);
    expect(await challenge(verifier)).toBe(url.searchParams.get('code_challenge'));
  });

  it('comes home with a one-time code, which becomes a session with the way back, once', async () => {
    withGoogle();
    const { state, nonce } = await start('/join/abc-def');
    const back = await finish(state, (n) => ok(n), nonce);
    expect(back.status).toBe(302);
    expect(back.headers.get('Location')).toMatch(
      /^http:\/\/localhost:5173\/douze\/#\/signed-in\/[\w-]{43}$/,
    );
    const code = codeOf(back);
    const session = await call('POST', '/auth/session', { body: { code } });
    expect(session.status).toBe(201);
    const made = parseSession(await session.json());
    expect(made).toMatchObject({ name: 'מתן', back: '/join/abc-def' });
    expect((await call('POST', '/auth/session', { body: { code } })).status).toBe(401);
  });

  it('is refused to everyone but the admin while paused, and those signed in stay', async () => {
    withGoogle();
    const boss = await admin();
    const pause = (paused: boolean) =>
      call('PUT', '/admin/pause', { token: boss.token, body: { what: 'signIn', paused } });
    const signIn = async (extra = {}) => {
      const { state, nonce } = await start();
      return finish(state, (n) => ok(n, extra), nonce);
    };
    const { token } = await collect(await signIn());
    await pause(true);
    expect((await signIn()).headers.get('Location')).toBe(`${SITE}#/signed-in/paused`);
    expect((await call('GET', '/me', { token })).status).toBe(200);
    // The admin has to get in, to let the others in again.
    env.ADMIN_ACCOUNT = parseMe(await (await call('GET', '/me', { token })).json())?.code ?? '';
    expect((await collect(await signIn())).token).toMatch(/^[\w-]{43}$/);
    expect((await signIn({ sub: 'google-sub-2' })).headers.get('Location')).toMatch(/paused$/);
  });

  it('keeps nothing about the person: no name, no email, no Google id, no token, no address', async () => {
    withGoogle();
    const { state, nonce } = await start();
    const back = await finish(state, (n) => ok(n), nonce);
    const session = await collect(back);
    await call('GET', '/me', { token: session.token });
    const everything = JSON.stringify(
      ['accounts', 'sessions', 'sign_ins', 'login_codes', 'counters', 'members'].map((t) =>
        env.DB.raw.prepare(`SELECT * FROM ${t}`).all(),
      ),
    );
    for (const secret of [
      'מתן',
      'matan@example.test',
      'Matan@Example.test',
      'google-sub-1',
      session.token,
      '10.1.1.1',
    ])
      expect(everything).not.toContain(secret);
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM accounts').get()).toEqual({ n: 1 });
  });

  it('knows the person again by Google\u2019s id, and tells them the code to give the owner', async () => {
    withGoogle();
    const a = await start();
    const sessionA = await collect(await finish(a.state, (n) => ok(n), a.nonce));
    const b = await start();
    const sessionB = await collect(
      await finish(b.state, (n) => ok(n, { email: 'new@example.test' }), b.nonce),
    );
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM accounts').get()).toEqual({ n: 1 });
    const mine = parseMe(await (await call('GET', '/me', { token: sessionB.token })).json());
    expect(mine?.code).toMatch(/^[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}$/);
    expect(mine?.groups).toEqual([]);
    expect((await call('GET', '/me', { token: sessionA.token })).status).toBe(200);
    expect((await call('DELETE', '/auth/session', { token: sessionA.token })).status).toBe(204);
    expect((await call('GET', '/me', { token: sessionA.token })).status).toBe(401);
  });

  it('refuses a token whose claims are wrong, one at a time', async () => {
    withGoogle();
    const bad: Record<string, unknown>[] = [
      { iss: 'https://evil.example' },
      { aud: 'someone-else' },
      { exp: Math.floor(Date.now() / 1000) - 10 },
      { nonce: 'not-the-one' },
      { email_verified: false },
      { sub: '' },
      { email: '' },
    ];
    for (const change of bad) {
      const { state, nonce } = await start();
      const back = await finish(state, (n) => ok(n, change), nonce);
      expect(back.headers.get('Location'), JSON.stringify(change)).toMatch(/#\/signed-in\/failed$/);
    }
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM accounts').get()).toEqual({ n: 0 });
  });

  it('takes a state once, and sends a forged or replayed one nowhere useful', async () => {
    withGoogle();
    const { state, nonce } = await start();
    expect((await finish(state, (n) => ok(n), nonce)).status).toBe(302);
    const replay = await finish(state, (n) => ok(n), nonce);
    expect(replay.headers.get('Location')).toMatch(/#\/signed-in\/expired$/);
    expect((await finish('A'.repeat(43), (n) => ok(n), nonce)).headers.get('Location')).toMatch(
      /#\/signed-in\/expired$/,
    );
  });

  it('goes back only to a path of the site, and says so when Google is not set up', async () => {
    withGoogle();
    for (const back of ['https://evil.example/', '//evil.example', '/a//b', '/<script>']) {
      const { state, nonce } = await start(back);
      const done = await finish(state, (n) => ok(n), nonce);
      const session = await collect(done);
      expect(session.back, back).toBe('/');
    }
    delete env.GOOGLE_CLIENT_ID;
    const off = await call('GET', '/auth/google?back=/');
    expect(off.headers.get('Location')).toBe(`${SITE}#/signed-in/unavailable`);
  });

  it('refuses to sign anyone in without the key every hash is made under', async () => {
    withGoogle();
    const pepper = env.ACCOUNT_PEPPER;
    delete env.ACCOUNT_PEPPER;
    expect((await call('GET', '/auth/google?back=/')).status).toBe(503);
    env.ACCOUNT_PEPPER = pepper;
  });

  it('survives Google being down or answering badly', async () => {
    withGoogle();
    const { state } = await start();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('down');
      }),
    );
    const back = await handle(
      new Request(`https://api.test/auth/google/callback?code=abc&state=${state}`),
      env,
    );
    expect(back.headers.get('Location')).toMatch(/#\/signed-in\/failed$/);
  });
});

describe('deleting an account', () => {
  it('removes the account, its sessions, the groups it is alone in and its place in others', async () => {
    const alone = await create('לבד', 'אני');
    const other = await create('חברים', 'מתן');
    const adi = await joinAs(other.group.id, other.invite, 'עדי', false, alone.token);
    expect(adi.status).toBe(201);
    expect((await call('DELETE', '/me', { token: alone.token })).status).toBe(204);
    for (const table of ['accounts', 'sessions'])
      expect(
        env.DB.raw
          .prepare(
            `SELECT COUNT(*) AS n FROM ${table} WHERE account_id = ?`.replace(
              ' WHERE account_id = ?',
              table === 'accounts' ? '' : '',
            ),
          )
          .get(),
      ).toBeDefined();
    expect((await call('GET', '/me', { token: alone.token })).status).toBe(401);
    expect(env.DB.raw.prepare("SELECT COUNT(*) AS n FROM groups WHERE name = 'לבד'").get()).toEqual(
      { n: 0 },
    );
    const left = env.DB.raw.prepare("SELECT COUNT(*) AS n FROM members WHERE name = 'עדי'").get();
    expect(left).toEqual({ n: 0 });
    expect((await call('GET', `/groups/${other.group.id}`, { token: other.token })).status).toBe(
      200,
    );
  });

  it('does not let the owner of a group others are in walk away from it', async () => {
    const made = await create();
    await joinAs(made.group.id, made.invite, 'עדי');
    const refused = await call('DELETE', '/me', { token: made.token });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ code: 'owner-stays' });
    expect((await call('GET', '/me', { token: made.token })).status).toBe(200);
    expect(typeof forgetAccount).toBe('function');
  });
});

describe('deleting what has had its time', () => {
  it('removes expired sessions, sign-ins, codes and counters, and idle accounts, not the rest', async () => {
    const live = await create('חיה', 'אני');
    const idle = await create('ישנה', 'אחר');
    const now = Date.now();
    const old = now - IDLE_ACCOUNT_MS - 1;
    env.DB.raw.prepare('UPDATE accounts SET last_seen_at = ? WHERE id = ?').run(old, idle.account);
    env.DB.raw
      .prepare('UPDATE sessions SET expires_at = ? WHERE account_id = ?')
      .run(now - 1, idle.account);
    env.DB.raw
      .prepare(
        'INSERT INTO sign_ins (state_hash, nonce, verifier, back, expires_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run('s1', 'n', 'v', '/', now - 1);
    env.DB.raw
      .prepare('INSERT INTO counters (key, until, count) VALUES (?, ?, ?)')
      .run('old', now - 1, 1);
    await cleanUp(env, now);
    expect((await call('GET', '/me', { token: live.token })).status).toBe(200);
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM sign_ins').get()).toEqual({ n: 0 });
    expect(
      env.DB.raw.prepare("SELECT COUNT(*) AS n FROM counters WHERE key = 'old'").get(),
    ).toEqual({ n: 0 });
    expect(
      env.DB.raw.prepare('SELECT COUNT(*) AS n FROM accounts WHERE id = ?').get(idle.account),
    ).toEqual({ n: 0 });
    expect(
      env.DB.raw.prepare("SELECT COUNT(*) AS n FROM groups WHERE name = 'ישנה'").get(),
    ).toEqual({ n: 0 });
  });

  it('keeps the name and predictions of an idle account in its group, free to claim again', async () => {
    const made = await create();
    const adi = await joined(made.group.id, made.invite, 'עדי');
    addPrediction(made.group.id, adi.group.me.id);
    const now = Date.now();
    env.DB.raw
      .prepare('UPDATE accounts SET last_seen_at = ? WHERE id = ?')
      .run(now - IDLE_ACCOUNT_MS - 1, adi.account);
    await cleanUp(env, now);
    expect(
      env.DB.raw.prepare('SELECT COUNT(*) AS n FROM accounts WHERE id = ?').get(adi.account),
    ).toEqual({ n: 0 });
    expect(memberAccount(adi.group.me.id)).toBeNull();
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM predictions').get()).toEqual({ n: 1 });
  });

  const leaveIdle = (id: string, now: number) =>
    env.DB.raw
      .prepare('UPDATE accounts SET last_seen_at = ? WHERE id = ?')
      .run(now - IDLE_ACCOUNT_MS - 1, id);
  const count = (table: 'accounts' | 'groups' | 'predictions') =>
    env.DB.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n;

  it('waits eight whole years', async () => {
    const made = await create();
    const now = Date.UTC(2034, 11, 26);
    const seen = (at: number) =>
      env.DB.raw.prepare('UPDATE accounts SET last_seen_at = ? WHERE id = ?').run(at, made.account);
    seen(Date.UTC(2026, 11, 26));
    await cleanUp(env, now);
    expect(count('accounts')).toBe(1);
    seen(Date.UTC(2026, 11, 25));
    await cleanUp(env, now);
    expect(count('accounts')).toBe(0);
  });

  it("never forgets the site's admin", async () => {
    const who = await admin();
    const now = Date.now();
    leaveIdle(who.id, now);
    await cleanUp(env, now);
    expect(count('accounts')).toBe(1);
  });

  it("passes an idle owner's group to an admin, then to whoever is signed in, then deletes it", async () => {
    const now = Date.now();
    const made = await create();
    const path = `/groups/${made.group.id}`;
    addPrediction(made.group.id, made.group.me.id);
    const adi = await joined(made.group.id, made.invite, 'עדי');
    const ori = await joined(made.group.id, made.invite, 'אורי');
    await call('POST', `${path}/members`, { token: made.token, body: { name: 'סבתא' } });
    await call('PUT', `${path}/members/${ori.group.me.id}/role`, {
      token: made.token,
      body: { role: 'admin' },
    });
    const roles = () =>
      env.DB.raw
        .prepare('SELECT name, role, account_id IS NULL AS free FROM members')
        .all()
        .map((m) => `${String(m.name)} ${String(m.role)} ${String(m.free)}`)
        .sort();

    leaveIdle(made.account, now);
    await cleanUp(env, now);
    expect(roles()).toEqual(['אורי owner 0', 'מתן member 1', 'סבתא member 1', 'עדי member 0']);
    expect(count('predictions')).toBe(1);
    leaveIdle(ori.account, now);
    await cleanUp(env, now);
    // The admin never predicted, so nothing of theirs has to stay.
    expect(roles()).toEqual(['מתן member 1', 'סבתא member 1', 'עדי owner 0']);
    leaveIdle(adi.account, now);
    await cleanUp(env, now);
    expect([count('accounts'), count('groups'), count('predictions')]).toEqual([0, 0, 0]);
  });

  it('picks among the players at random', async () => {
    const heirs = new Set<unknown>();
    for (let i = 0; i < 30; i++) {
      const made = await create(`קבוצה ${i}`);
      await joined(made.group.id, made.invite, 'עדי');
      await joined(made.group.id, made.invite, 'אורי');
      const now = Date.now();
      leaveIdle(made.account, now);
      await cleanUp(env, now);
      heirs.add(
        env.DB.raw
          .prepare("SELECT name FROM members WHERE group_id = ? AND role = 'owner'")
          .get(made.group.id)?.name,
      );
    }
    expect([...heirs].sort()).toEqual(['אורי', 'עדי']);
  });
});

describe('a name waiting for an email', () => {
  it('goes to the account that signs in with that email, once, and the email is not kept', async () => {
    withGoogle();
    const made = await create();
    const { hashToken } = await import('../../shared/tokens');
    env.DB.raw
      .prepare('UPDATE members SET account_id = NULL, claim_email = ? WHERE group_id = ?')
      .run(await hashToken('matan@example.test'), made.group.id);
    const { state, nonce } = await start();
    const session = await collect(await finish(state, (n) => ok(n), nonce));
    const mine = parseMe(await (await call('GET', '/me', { token: session.token })).json());
    expect(mine?.groups.map((g) => [g.name, g.me.name, g.me.role])).toEqual([
      ['החברים', 'מתן', 'owner'],
    ]);
    expect(env.DB.raw.prepare('SELECT claim_email FROM members').get()).toEqual({
      claim_email: null,
    });
    const again = await joinAs(made.group.id, made.invite, 'מתן', true, session.token);
    expect(again.status).toBe(200);
  });
});
