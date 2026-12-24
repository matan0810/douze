import { beforeEach, expect, vi } from 'vitest';
import { parseMe } from '../../shared/accounts';
import { parseJoined } from '../../shared/groups';
import { newId } from '../../shared/ids';
import type { OfficialDraft } from '../../shared/official';
import { newToken } from '../../shared/tokens';
import type { YearDetails } from '../../shared/years';
import { keyed } from '../src/pepper';
import { handle } from '../src/app';
import type { Env } from '../src/env';
import { testDatabase } from './sqlite';

/**
 * The Worker as the tests call it: a fresh database for every test, a request from its own
 * internet address unless one is given, and the steps most tests start with.
 */
export const env: Env & { DB: ReturnType<typeof testDatabase> } = {
  ALLOWED_ORIGINS: 'http://localhost:5173',
  DB: testDatabase(),
  ACCOUNT_PEPPER: 'test-pepper-test-pepper-test-pepper-0123456789',
  SITE_URL: 'http://localhost:5173/douze/',
};
let ip = 0;

beforeEach(() => {
  env.DB = testDatabase();
  delete env.ADMIN_ACCOUNT;
  delete env.VERSION;
  delete env.DEPLOYED_AT;
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

export function call(
  method: string,
  path: string,
  {
    token,
    invite,
    body,
    from,
  }: { token?: string; invite?: string; body?: unknown; from?: string } = {},
) {
  const headers: Record<string, string> = { 'CF-Connecting-IP': from ?? `10.0.0.${++ip % 250}` };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (invite) headers['X-Invite'] = invite;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return handle(
    new Request(`https://api.test${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
  );
}

let people = 0;

/**
 * A signed-in account, made straight in the database (Google's own flow is tested apart,
 * in `google.test.ts`): its session token, as the site would hold it.
 */
export async function account() {
  const n = ++people;
  const id = newId();
  const token = newToken();
  const now = Date.now();
  env.DB.raw
    .prepare('INSERT INTO accounts (id, google_sub, created_at, last_seen_at) VALUES (?, ?, ?, ?)')
    .run(id, await keyed(env, `google:sub-${n}`), now, now);
  env.DB.raw
    .prepare(
      'INSERT INTO sessions (token_hash, account_id, created_at, seen_at, expires_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run(await keyed(env, token), id, now, now, now + 86_400_000);
  return { id, token };
}

/** A group made by a new account: what came back, with the owner's session token. */
export async function create(group = 'החברים', me = 'מתן') {
  const owner = await account();
  const answer = await call('POST', '/groups', { token: owner.token, body: { group, me } });
  expect(answer.status).toBe(201);
  const made = parseJoined(await answer.json());
  if (!made?.invite) throw new Error('no group');
  return { ...made, invite: made.invite, token: owner.token, account: owner.id };
}

/** Joins as the given account, or as a new one. */
export async function joinAs(
  groupId: string,
  invite: string,
  name: string,
  claim = false,
  token?: string,
) {
  const who = token ? { token } : await account();
  return call('POST', `/groups/${groupId}/join`, {
    token: who.token,
    invite,
    body: { name, claim },
  });
}

/** A new account joined under a name, with its session token. */
export async function joined(groupId: string, invite: string, name: string) {
  const who = await account();
  const answer = await joinAs(groupId, invite, name, false, who.token);
  const made = parseJoined(await answer.json());
  if (!made) throw new Error('not joined');
  return { ...made, token: who.token, account: who.id };
}

/** The site's admin: a new account, named in the Worker's secret as the owner does it. */
export async function admin() {
  const who = await account();
  const me = parseMe(await (await call('GET', '/me', { token: who.token })).json());
  env.ADMIN_ACCOUNT = me?.code;
  return who;
}

/** A year published by the admin for every group; the details are left unknown unless given. */
export async function publishYear(
  token: string,
  year: number,
  stages: OfficialDraft['stages'],
  details: YearDetails = { hostCountry: null, date: null, runningOrder: [] },
  countries: string[] = [],
) {
  const saved = await call('PUT', `/official/${year}`, {
    token,
    body: { details: { ...details, countries }, stages },
  });
  expect(saved.status).toBe(200);
  const published = await call('POST', `/official/${year}/publish`, { token });
  expect(published.status).toBe(200);
}

/** A finished prediction of a past year, straight in the database. */
export function addPrediction(groupId: string, memberId: string) {
  env.DB.raw
    .prepare(
      `INSERT INTO predictions (group_id, year, stage, member_id, body, updated_at)
       VALUES (?, 2024, 'final', ?, '{}', 1)`,
    )
    .run(groupId, memberId);
}

/** The account a name belongs to: null for a freed name, undefined for a deleted one. */
export function memberAccount(memberId: string): unknown {
  return env.DB.raw.prepare('SELECT account_id FROM members WHERE id = ?').get(memberId)
    ?.account_id;
}
