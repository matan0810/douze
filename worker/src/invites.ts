import { isSecret } from '../../shared/ids';
import { hashToken, newToken } from '../../shared/tokens';
import { allow, caller } from './auth';
import type { Env } from './env';
import { invited, log, writer } from './groups';
import { json } from './http';
import { seal, unseal } from './seal';
import { first, textOrNull } from './sql';

/** The group's invitation link, kept so that any of its managers can send it, from any device. */

const purpose = (groupId: string) => `invite:${groupId}`;

/** A new secret, and the two forms it is kept in: to check one presented, and to show it again. */
export async function newInvite(env: Env, groupId: string) {
  const invite = newToken();
  return {
    invite,
    hash: await hashToken(invite),
    sealed: await seal(env, purpose(groupId), invite),
  };
}

/** GET /groups/:id/invite: the link's secret, or null for a link made before it was kept. */
export async function readInvite(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await caller(request, env, groupId);
  allow(who, 'invite.read');
  const row = await first(
    env.DB.prepare('SELECT invite_sealed FROM groups WHERE id = ?1').bind(groupId),
  );
  const sealed = row && textOrNull(row, 'invite_sealed');
  const invite = sealed && (await unseal(env, purpose(groupId), sealed));
  return json({ invite: isSecret(invite) ? invite : null });
}

/**
 * PUT /groups/:id/invite, with the secret in `X-Invite`: a manager's device hands over the link
 * it has from before the server kept it, so the link that was sent goes on working.
 */
export async function keepInvite(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await writer(request, env, groupId);
  allow(who, 'invite.read');
  const { secret } = await invited(request, env, groupId);
  // By its hash: a link renewed meanwhile is not replaced by the old one.
  await env.DB.prepare('UPDATE groups SET invite_sealed = ?1 WHERE id = ?2 AND invite_hash = ?3')
    .bind(await seal(env, purpose(groupId), secret), groupId, await hashToken(secret))
    .run();
  return json({ invite: secret });
}

/** POST /groups/:id/invite: a new link in place of the old one, which stops working. */
export async function rotateInvite(request: Request, env: Env, groupId: string): Promise<Response> {
  const sql = env.DB;
  const who = await writer(request, env, groupId);
  allow(who, 'invite.rotate');
  const { invite, hash, sealed } = await newInvite(env, groupId);
  await sql.batch([
    sql
      .prepare('UPDATE groups SET invite_hash = ?1, invite_sealed = ?2 WHERE id = ?3')
      .bind(hash, sealed, groupId),
    ...log(sql, groupId, who.member.name, 'invite.rotate', null),
  ]);
  return json({ invite });
}
