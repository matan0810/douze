import { expect, it } from 'vitest';
import { parseOverview } from '../../shared/site';
import { dayOfUse, USE_KEEP_DAYS, USES_PER_HOUR } from '../../shared/usage';
import { admin, call, env } from '../test/client';
import { cleanUp } from './cleanup';
import { readUses } from './uses';

const send = (uses: unknown, from?: string) => call('POST', '/uses', { body: { uses }, from });
const add = (day: number, devices: number, event = 'visit') =>
  env.DB.raw.prepare('INSERT INTO uses VALUES (?, ?, ?)').run(dayOfUse(day), event, devices);
const DAY = 86_400_000;

it('adds each device to the sums, and the admin alone reads them', async () => {
  expect((await send(['visit'])).status).toBe(204);
  await send(['visit', 'account']);
  const { token } = await admin();
  const seen = parseOverview(await (await call('GET', '/admin', { token })).json());
  expect(seen?.uses).toEqual({ visit: { week: 2, month: 2 }, account: { week: 1, month: 1 } });
  expect((await call('GET', '/uses')).status).toBe(405);
});

it('sums the last seven days and the last thirty, today in both', async () => {
  const now = Date.UTC(2027, 4, 15, 12);
  for (const [ago, devices] of [
    [0, 1],
    [6, 10],
    [7, 100],
    [29, 1000],
    [30, 10_000],
  ] as const)
    add(now - ago * DAY, devices);
  add(now, 5, 'no-longer-counted');
  expect((await readUses(env.DB, now)).visit).toEqual({ week: 11, month: 1111 });
});

it('keeps nothing of who sent it', async () => {
  await send(['visit'], '203.0.113.7');
  const rows = env.DB.raw.prepare('SELECT event, devices FROM uses').all();
  expect(JSON.stringify(rows)).toBe('[{"event":"visit","devices":1}]');
  const counters = env.DB.raw.prepare('SELECT * FROM counters').all();
  expect(JSON.stringify(counters)).not.toContain('203.0');
});

it('refuses anything that is not a use, and a flood from one address', async () => {
  for (const bad of [['x'], [], ['visit', 'visit', 'visit'], 'visit', null])
    expect((await send(bad)).status).toBe(400);
  const from = '192.0.2.9';
  for (let i = 0; i < USES_PER_HOUR; i++) await send(['visit'], from);
  expect((await send(['visit'], from)).status).toBe(429);
});

it('forgets a day after its time', async () => {
  const now = Date.now();
  add(now - (USE_KEEP_DAYS + 1) * DAY, 3);
  add(now - (USE_KEEP_DAYS - 1) * DAY, 4);
  await cleanUp(env, now);
  expect(env.DB.raw.prepare('SELECT devices FROM uses').all()).toEqual([{ devices: 4 }]);
});
