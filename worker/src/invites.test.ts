import { expect, it } from 'vitest';
import { newToken } from '../../shared/tokens';
import { call, create, env, joinAs, joined } from '../test/client';
import { seal, unseal } from './seal';

const read = async (group: string, token: string) =>
  (await call('GET', `/groups/${group}/invite`, { token })).json();

it('shows the link again to every manager, and to nobody else', async () => {
  const { group, invite, token } = await create();
  expect(await read(group.id, token)).toEqual({ invite });
  const adi = await joined(group.id, invite, 'עדי');
  const path = `/groups/${group.id}/invite`;
  expect((await call('GET', path, { token: adi.token })).status).toBe(403);
  expect((await call('PUT', path, { token: adi.token, invite })).status).toBe(403);
  expect((await call('GET', path)).status).toBe(401);
  expect((await call('GET', path, { token: (await create()).token })).status).toBe(401);
  await call('PUT', `/groups/${group.id}/members/${adi.group.me.id}/role`, {
    token,
    body: { role: 'admin' },
  });
  expect(await read(group.id, adi.token)).toEqual({ invite });
});

it('keeps the secret sealed, for its own group, and shows a new one once renewed', async () => {
  const { group, invite, token } = await create();
  expect(JSON.stringify(env.DB.raw.prepare('SELECT * FROM groups').all())).not.toContain(invite);
  const answer = await call('POST', `/groups/${group.id}/invite`, { token });
  const renewed = (await answer.json()) as { invite: string };
  expect(renewed.invite).not.toBe(invite);
  expect(await read(group.id, token)).toEqual(renewed);

  const sealed = await seal(env, 'a', invite);
  expect(await seal(env, 'a', invite)).not.toBe(sealed);
  expect(await unseal(env, 'a', sealed)).toBe(invite);
  expect(await unseal(env, 'b', sealed)).toBeUndefined();
  expect(await unseal(env, 'a', `${sealed.slice(0, -4)}AAA=`)).toBeUndefined();
});

it('goes with its group: once deleted, nothing of the link is left', async () => {
  const { group, token } = await create();
  const kept = () =>
    env.DB.raw.prepare('SELECT invite_sealed FROM groups WHERE id = ?').all(group.id);
  expect(kept()).toHaveLength(1);
  const body = { confirm: group.name };
  expect((await call('DELETE', `/groups/${group.id}`, { token, body })).status).toBe(204);
  expect(kept()).toEqual([]);
});

it('takes a link from before it was kept, from a device that has it', async () => {
  const { group, invite, token } = await create();
  env.DB.raw.prepare('UPDATE groups SET invite_sealed = NULL').run();
  expect(await read(group.id, token)).toEqual({ invite: null });
  const path = `/groups/${group.id}/invite`;
  expect((await call('PUT', path, { token, invite: newToken() })).status).toBe(403);
  expect(await read(group.id, token)).toEqual({ invite: null });
  expect((await call('PUT', path, { token, invite })).status).toBe(200);
  expect(await read(group.id, token)).toEqual({ invite });
  expect((await joinAs(group.id, invite, 'אורי')).status).toBe(201);
});
