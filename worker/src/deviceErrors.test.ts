import { expect, it } from 'vitest';
import { DEVICE_ERRORS_KEPT, REPORTS_PER_HOUR } from '../../shared/deviceErrors';
import { parseOverview } from '../../shared/site';
import { admin, call, env } from '../test/client';
import { cleanUp } from './cleanup';

const failure = { version: '1.2.3', screen: 'reveal', kind: 'TypeError', place: '12:3456' };
const report = (body: unknown) => call('POST', '/errors', { body, from: '192.0.2.7' });
const rows = () => env.DB.raw.prepare('SELECT * FROM device_errors').all();

it('counts a failure told by anyone, and shows it to the admin alone', async () => {
  expect((await report(failure)).status).toBe(204);
  expect((await report(failure)).status).toBe(204);
  expect((await report({ ...failure, screen: 'home' })).status).toBe(204);
  const { token } = await admin();
  const seen = parseOverview(await (await call('GET', '/admin', { token })).json());
  expect(seen?.deviceErrors).toHaveLength(2);
  expect(seen?.deviceErrors).toContainEqual(expect.objectContaining({ ...failure, count: 2 }));
  expect((await call('GET', '/errors')).status).toBe(405);
});

it('keeps nothing but the closed lists: no words, no address, no unknown field', async () => {
  for (const bad of [
    { ...failure, message: 'עדי' },
    { ...failure, kind: 'עדי' },
    { ...failure, screen: 'group/AAAA' },
    { ...failure, place: 'https://a.b:1:2' },
    { ...failure, version: 'x' },
    null,
  ])
    expect((await report(bad)).status).toBe(400);
  expect(rows()).toEqual([]);
  await report(failure);
  expect(Object.keys(rows()[0] ?? {})).toEqual([
    'version',
    'screen',
    'kind',
    'place',
    'count',
    'last_at',
  ]);
});

it('stops one address that tells too much', async () => {
  for (let i = 0; i < REPORTS_PER_HOUR; i++) expect((await report(failure)).status).toBe(204);
  expect((await report(failure)).status).toBe(429);
});

it('does not grow past its size, and still counts what it knows', async () => {
  const insert = env.DB.raw.prepare(
    "INSERT INTO device_errors VALUES ('1.0.0','home','Error',?,1,1)",
  );
  for (let i = 0; i < DEVICE_ERRORS_KEPT; i++) insert.run(`1:${i}`);
  await report(failure);
  await report({ version: '1.0.0', screen: 'home', kind: 'Error', place: '1:7' });
  expect(rows()).toHaveLength(DEVICE_ERRORS_KEPT);
  expect(rows()).toContainEqual(expect.objectContaining({ place: '1:7', count: 2 }));
});

it('forgets a failure not seen for 90 days', async () => {
  await report(failure);
  await cleanUp(env, Date.now() + 91 * 24 * 60 * 60 * 1000);
  expect(rows()).toEqual([]);
});
