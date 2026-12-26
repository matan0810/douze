import { describe, expect, it } from 'vitest';
import { LIMITS } from '../../shared/config';
import { parseGroupView, parseJoined } from '../../shared/groups';
import { addPrediction, call, create, env, joinAs, joined } from '../test/client';

async function family() {
  const made = await create();
  const adi = await joined(made.group.id, made.invite, 'עדי');
  const ori = await joined(made.group.id, made.invite, 'אורי');
  const path = `/groups/${made.group.id}`;
  const roles = async (token: string) =>
    Object.fromEntries(
      (parseGroupView(await (await call('GET', path, { token })).json())?.members ?? []).map(
        (m) => [m.name, m.role],
      ),
    );
  return { made, adi, ori, path, roles };
}

describe('removing a player', () => {
  const remove = (path: string, token: string, id: string) =>
    call('DELETE', `${path}/members/${id}`, { token });

  it('is for the managers: never the owner, and an admin only by the owner', async () => {
    const { made, adi, ori, path } = await family();
    const dana = await joined(made.group.id, made.invite, 'דנה');
    for (const { group } of [adi, dana])
      await call('PUT', `${path}/members/${group.me.id}/role`, {
        token: made.token,
        body: { role: 'admin' },
      });
    expect((await remove(path, ori.token, adi.group.me.id)).status).toBe(403);
    expect((await remove(path, adi.token, made.group.me.id)).status).toBe(403);
    expect((await remove(path, adi.token, dana.group.me.id)).status).toBe(403);
    expect((await remove(path, adi.token, ori.group.me.id)).status).toBe(200);
    expect((await remove(path, made.token, dana.group.me.id)).status).toBe(200);
    expect((await call('GET', path, { token: ori.token })).status).toBe(401);
  });

  it('never deletes a prediction: a name that has some stays with them', async () => {
    const { made, adi, ori, path, roles } = await family();
    addPrediction(made.group.id, adi.group.me.id);
    await remove(path, made.token, adi.group.me.id);
    await remove(path, made.token, ori.group.me.id);
    expect(Object.keys(await roles(made.token)).sort()).toEqual(['מתן', 'עדי'].sort());
    // Only its history is left, and that is not a manager's to delete.
    expect((await remove(path, made.token, adi.group.me.id)).status).toBe(404);
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM predictions').get()).toEqual({ n: 1 });
  });
});

describe('what stays after someone is out of the group', () => {
  const predictions = () => env.DB.raw.prepare('SELECT COUNT(*) AS n FROM predictions').get();

  it.each(['taken out', 'left'])(
    'their nickname and predictions, also when they delete their account later: %s',
    async (how) => {
      const { made, adi, path, roles } = await family();
      addPrediction(made.group.id, adi.group.me.id);
      if (how === 'left') await call('DELETE', `${path}/members/me`, { token: adi.token });
      else await call('DELETE', `${path}/members/${adi.group.me.id}`, { token: made.token });
      expect((await call('DELETE', '/me', { token: adi.token })).status).toBe(204);
      expect(Object.keys(await roles(made.token))).toContain('עדי');
      expect(predictions()).toEqual({ n: 1 });
    },
  );

  it('nothing, when they delete the account while still in it', async () => {
    const { made, adi, roles } = await family();
    addPrediction(made.group.id, adi.group.me.id);
    expect((await call('DELETE', '/me', { token: adi.token })).status).toBe(204);
    expect(Object.keys(await roles(made.token))).not.toContain('עדי');
    expect(predictions()).toEqual({ n: 0 });
  });
});

describe('adding someone who has not signed in', () => {
  it('takes a nickname and nothing else, from a manager', async () => {
    const { made, adi, path } = await family();
    const add = (token: string, body: unknown) => call('POST', `${path}/members`, { token, body });
    expect((await add(adi.token, { name: 'סבתא' })).status).toBe(403);
    expect((await add(made.token, { name: 'סבתא', email: 'a@example.test' })).status).toBe(400);
    expect((await add(made.token, { name: ' ' })).status).toBe(400);
    const added = await add(made.token, { name: 'סבתא' });
    expect(added.status).toBe(201);
    expect(
      parseGroupView(await added.json())?.members.find((m) => m.name === 'סבתא'),
    ).toMatchObject({
      name: 'סבתא',
      role: 'member',
      waiting: true,
      unused: true,
    });
    expect(await (await add(made.token, { name: 'סבתא' })).json()).toMatchObject({
      code: 'name-taken',
    });
    const claimed = await joinAs(made.group.id, made.invite, 'סבתא', true);
    expect(parseJoined(await claimed.json())?.group.me.name).toBe('סבתא');
  });

  it('can be undone while nothing was predicted', async () => {
    const { made, path, roles } = await family();
    const added = await call('POST', `${path}/members`, {
      token: made.token,
      body: { name: 'סבתא' },
    });
    const id = parseGroupView(await added.json())?.members.find((m) => m.name === 'סבתא')?.id ?? '';
    expect((await call('DELETE', `${path}/members/${id}`, { token: made.token })).status).toBe(200);
    expect(Object.keys(await roles(made.token))).not.toContain('סבתא');
  });

  it('stops at the limit of members', async () => {
    const { made, path } = await family();
    const add = (n: number) =>
      call('POST', `${path}/members`, { token: made.token, body: { name: `שחקן ${n}` } });
    for (let n = 3; n < LIMITS.membersPerGroup; n++) expect((await add(n)).status).toBe(201);
    expect(await (await add(99)).json()).toMatchObject({ code: 'group-full' });
  });
});

describe('two people at the same moment', () => {
  /** One request looks the name up; before it writes, another does the whole of the same. */
  async function atOnce(run: () => Promise<Response>) {
    const { prepare } = env.DB;
    let other: Response | undefined;
    env.DB.prepare = (query) => {
      const statement = prepare(query);
      if (!query.includes('WHERE group_id = ?1 AND name = ?2')) return statement;
      env.DB.prepare = prepare;
      const { bind } = statement;
      statement.bind = (...values) => {
        const bound = bind.apply(statement, values);
        const first = bound.first.bind(bound);
        bound.first = async () => {
          const row = await first();
          other = await run();
          return row;
        };
        return bound;
      };
      return statement;
    };
    const late = await run();
    return [other?.status, late.status];
  }

  it('claim one name: the first has it, and the other is told it is taken', async () => {
    const { made, adi, path } = await family();
    addPrediction(made.group.id, adi.group.me.id);
    await call('DELETE', `${path}/members/me`, { token: adi.token });
    const claim = () => joinAs(made.group.id, made.invite, 'עדי', true);
    expect(await atOnce(claim)).toEqual([201, 409]);
  });

  it('take one new name: the same', async () => {
    const { made } = await family();
    expect(await atOnce(() => joinAs(made.group.id, made.invite, 'דנה'))).toEqual([201, 409]);
  });
});
