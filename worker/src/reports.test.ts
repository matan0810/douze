import { expect, it } from 'vitest';
import {
  parseReports,
  REPORT_DAYS,
  REPORT_MAX,
  REPORTS_KEPT,
  REPORTS_PER_DAY,
} from '../../shared/reports';
import { account, admin, call, env } from '../test/client';
import { cleanUp } from './cleanup';

const DAY = 24 * 60 * 60 * 1000;
const report = { words: 'הכפתור לא נלחץ', screen: 'mine', version: '1.2.3' };
const send = (token?: string, body: unknown = report) => call('POST', '/reports', { token, body });
const rows = () => env.DB.raw.prepare('SELECT * FROM reports').all();

it('is read by the admin alone, and goes once handled', async () => {
  const player = await account();
  expect((await send(player.token)).status).toBe(204);
  const { token } = await admin();
  const list = parseReports(await (await call('GET', '/admin/reports', { token })).json());
  expect(list).toEqual([expect.objectContaining(report)]);
  const path = `/admin/reports/${list?.[0]?.id}`;
  expect((await call('GET', '/admin/reports')).status).toBe(401);
  expect((await call('GET', '/admin/reports', { token: player.token })).status).toBe(403);
  expect((await call('DELETE', path, { token: player.token })).status).toBe(403);
  expect(rows()).toHaveLength(1);
  expect(await (await call('DELETE', path, { token })).json()).toEqual([]);
  expect(rows()).toEqual([]);
});

it('keeps nothing of who wrote it', async () => {
  const { id, token } = await account();
  await send(token);
  expect(Object.keys(rows()[0] ?? {}).sort()).toEqual(['at', 'id', 'screen', 'version', 'words']);
  expect(JSON.stringify(rows())).not.toContain(id);
  const counters = () => env.DB.raw.prepare('SELECT * FROM counters').all();
  expect(JSON.stringify(counters())).not.toContain(id);
  await cleanUp(env, Date.now() + DAY + 1);
  expect(counters()).toEqual([]);
});

it('takes a few a day, from someone signed in', async () => {
  expect((await send()).status).toBe(401);
  const { token } = await account();
  for (let i = 0; i < REPORTS_PER_DAY; i++) expect((await send(token)).status).toBe(204);
  expect((await send(token)).status).toBe(429);
  expect((await send((await account()).token)).status).toBe(204);
});

it('refuses what is not a report, and cuts one that is too long', async () => {
  const { token } = await account();
  for (const bad of [
    { ...report, words: ' ' },
    { ...report, words: 'א'.repeat(REPORT_MAX * 2 + 1) },
    { ...report, screen: 'group/AAAA' },
    { ...report, version: 'x' },
    { ...report, name: 'עדי' },
    null,
  ])
    expect((await send(token, bad)).status).toBe(400);
  await send(token, { ...report, words: 'א'.repeat(REPORT_MAX + 1) });
  expect(rows()).toEqual([expect.objectContaining({ words: 'א'.repeat(REPORT_MAX) })]);
});

it('does not grow past its size, and forgets a report after its time', async () => {
  const insert = env.DB.raw.prepare("INSERT INTO reports VALUES (?, 'x', 'home', '1.0.0', ?)");
  const now = Date.now();
  for (let i = 0; i < REPORTS_KEPT; i++) insert.run(`old-${i}`, now - DAY);
  expect((await send((await account()).token)).status).toBe(429);
  await cleanUp(env, now + (REPORT_DAYS - 2) * DAY);
  expect(rows()).toHaveLength(REPORTS_KEPT);
  await cleanUp(env, now + REPORT_DAYS * DAY);
  expect(rows()).toEqual([]);
});
