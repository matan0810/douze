import { parseOffer } from '../../shared/groups';
import { forgetAccount, partFromGroups } from './account';
import { allow } from './auth';
import type { Env } from './env';
import { body, log, view, writer } from './groups';
import { HttpError, json } from './http';
import { all, first, text, textOrNull, type Sql, type Statement } from './sql';

/**
 * A group passing from its owner to another member: offered and accepted while the owner is
 * here, or on its own once their account has been idle too long.
 */

async function offeredTo(sql: Sql, groupId: string): Promise<string | null> {
  const row = await first(sql.prepare('SELECT offered_to FROM groups WHERE id = ?1').bind(groupId));
  return row ? textOrNull(row, 'offered_to') : null;
}

/** PUT /groups/:id/offer {to}: the first step, by the owner, to someone signed in. */
export async function offerGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  const sql = env.DB;
  const who = await writer(request, env, groupId);
  allow(who, 'group.handover');
  const { to } = await body(request, parseOffer);
  const member = await first(
    sql
      .prepare(
        `SELECT name FROM members
         WHERE id = ?1 AND group_id = ?2 AND account_id IS NOT NULL AND role <> 'owner'`,
      )
      .bind(to, groupId),
  );
  if (!member) throw new HttpError(404, 'No such member', 'not-found');
  await sql.batch([
    sql.prepare('UPDATE groups SET offered_to = ?1 WHERE id = ?2').bind(to, groupId),
    ...log(sql, groupId, who.member.name, 'owner.offer', text(member, 'name')),
  ]);
  return json(await view(sql, groupId, who.group.name, who.member.id));
}

/** DELETE /groups/:id/offer: taken back by the owner, or turned down by whom it was made to. */
export async function dropOffer(request: Request, env: Env, groupId: string): Promise<Response> {
  const sql = env.DB;
  const who = await writer(request, env, groupId);
  if ((await offeredTo(sql, groupId)) !== who.member.id) allow(who, 'group.handover');
  await sql.prepare('UPDATE groups SET offered_to = NULL WHERE id = ?1').bind(groupId).run();
  return json(await view(sql, groupId, who.group.name, who.member.id));
}

/** POST /groups/:id/owner: the second step, by whom it was offered to. The old owner stays an admin. */
export async function acceptGroup(request: Request, env: Env, groupId: string): Promise<Response> {
  const sql = env.DB;
  const who = await writer(request, env, groupId);
  if ((await offeredTo(sql, groupId)) !== who.member.id)
    throw new HttpError(403, 'Not offered', 'forbidden');
  // Each step holds only while the offer does, so there is one owner at every moment.
  const offered = 'EXISTS (SELECT 1 FROM groups WHERE id = ?1 AND offered_to = ?2)';
  const { id, name } = who.member;
  await sql.batch([
    sql
      .prepare(
        `UPDATE members SET role = 'admin' WHERE group_id = ?1 AND role = 'owner' AND ${offered}`,
      )
      .bind(groupId, id),
    sql
      .prepare(`UPDATE members SET role = 'owner' WHERE group_id = ?1 AND id = ?2 AND ${offered}`)
      .bind(groupId, id),
    sql
      .prepare('UPDATE groups SET offered_to = NULL WHERE id = ?1 AND offered_to = ?2')
      .bind(groupId, id),
    ...log(sql, groupId, name, 'owner.change', name),
  ]);
  return json(await view(sql, groupId, who.group.name, id));
}

/**
 * An account idle too long: the groups it is alone in, its sessions and itself. Nobody asked
 * for this deletion, so its names and predictions stay in the groups others are in, and each it
 * owned passes to whoever signed in has been there longest, an admin before a player. With
 * nobody signed in the group waits, whole, for the site's admin to hand it to someone.
 */
export async function forgetIdleAccount(sql: Sql, accountId: string): Promise<Statement[]> {
  const heirs = await all(
    sql
      .prepare(
        `SELECT m.group_id, m.id, m.name FROM members o JOIN members m ON m.id =
           (SELECT h.id FROM members h
             WHERE h.group_id = o.group_id AND h.account_id IS NOT NULL AND h.account_id <> ?1
             ORDER BY h.role <> 'admin', h.joined_at, h.id LIMIT 1)
         WHERE o.account_id = ?1 AND o.role = 'owner'`,
      )
      .bind(accountId),
  );
  const [ownGroups, ...rest] = forgetAccount(sql, accountId);
  return [
    ...(ownGroups ? [ownGroups] : []),
    ...partFromGroups(sql, 'account_id = ?1', accountId),
    ...heirs.flatMap((heir) => {
      const group = text(heir, 'group_id');
      return [
        sql.prepare("UPDATE members SET role = 'owner' WHERE id = ?1").bind(text(heir, 'id')),
        sql.prepare('UPDATE groups SET offered_to = NULL WHERE id = ?1').bind(group),
        ...log(sql, group, null, 'owner.change', text(heir, 'name')),
      ];
    }),
    ...rest,
  ];
}
