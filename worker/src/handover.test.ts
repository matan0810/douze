import { describe, expect, it } from 'vitest';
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
  const seen = async (token: string) =>
    parseGroupView(await (await call('GET', path, { token })).json())?.offered;
  const offer = (token: string, to: string) =>
    call('PUT', `${path}/offer`, { token, body: { to } });
  return { made, adi, ori, path, roles, seen, offer };
}

describe('handing a group over', () => {
  it('takes two: the owner offers, and the other accepts', async () => {
    const { made, adi, ori, path, roles, seen, offer } = await family();
    const id = adi.group.me.id;
    expect((await offer(made.token, id)).status).toBe(200);
    expect(await roles(made.token)).toEqual({ מתן: 'owner', עדי: 'member', אורי: 'member' });
    // The two of them know of it, and nobody else.
    expect([await seen(made.token), await seen(adi.token), await seen(ori.token)]).toEqual([
      id,
      id,
      undefined,
    ]);
    expect((await call('POST', `${path}/owner`, { token: ori.token })).status).toBe(403);
    expect((await call('POST', `${path}/owner`, { token: adi.token })).status).toBe(200);
    expect(await roles(made.token)).toEqual({ מתן: 'admin', עדי: 'owner', אורי: 'member' });
    expect(await seen(adi.token)).toBeUndefined();
    expect((await call('POST', `${path}/owner`, { token: adi.token })).status).toBe(403);
    // No longer theirs to look after, so they may go.
    expect((await call('DELETE', `${path}/members/me`, { token: made.token })).status).toBe(204);
  });

  it('is the owner alone to offer, to someone signed in', async () => {
    const { made, adi, ori, path, offer } = await family();
    expect((await offer(adi.token, ori.group.me.id)).status).toBe(403);
    expect((await offer(made.token, made.group.me.id)).status).toBe(404);
    addPrediction(made.group.id, ori.group.me.id);
    await call('DELETE', `${path}/members/me`, { token: ori.token });
    expect((await offer(made.token, ori.group.me.id)).status).toBe(404);
    const other = await create('אחרים', 'דנה');
    expect((await offer(made.token, other.group.me.id)).status).toBe(404);
  });

  it('can be called off by either of the two, and by nobody else', async () => {
    const { made, adi, ori, path, seen, offer } = await family();
    for (const { token } of [made, adi]) {
      await offer(made.token, adi.group.me.id);
      expect((await call('DELETE', `${path}/offer`, { token: ori.token })).status).toBe(403);
      expect((await call('DELETE', `${path}/offer`, { token })).status).toBe(200);
      expect(await seen(made.token)).toBeUndefined();
      expect((await call('POST', `${path}/owner`, { token: adi.token })).status).toBe(403);
    }
  });

  it('ends with the person: whoever claims the name later was offered nothing', async () => {
    const { made, adi, path, offer } = await family();
    addPrediction(made.group.id, adi.group.me.id);
    await offer(made.token, adi.group.me.id);
    await call('DELETE', `${path}/members/${adi.group.me.id}/claim`, { token: made.token });
    const claimed = parseJoined(
      await (await joinAs(made.group.id, made.invite, 'עדי', true, adi.token)).json(),
    );
    expect(claimed?.group.me.id).toBe(adi.group.me.id);
    expect((await call('POST', `${path}/owner`, { token: adi.token })).status).toBe(403);
  });
});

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
    // A name nobody holds is no player to take out.
    expect((await remove(path, made.token, adi.group.me.id)).status).toBe(404);
    expect(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM predictions').get()).toEqual({ n: 1 });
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
