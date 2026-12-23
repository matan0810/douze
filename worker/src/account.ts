import type { Env } from './env';
import { HttpError } from './http';
import { signedIn } from './auth';
import { all, first, int, text, type Sql, type Statement } from './sql';

/**
 * An account's own affairs (SERVER.md in the template, "Sign-in"): the code it tells the
 * owner, and its deletion, by the person or by the schedule for one left idle.
 */

/** The code a person tells the owner to say who they are: 12 characters of the keyed id. */
export function accountCode(id: string): string {
  return [id.slice(0, 4), id.slice(4, 8), id.slice(8, 12)].join('-');
}

/** Whether the account owns a group that other members are in: it cannot just walk away. */
export async function ownsGroupWithOthers(sql: Sql, accountId: string): Promise<boolean> {
  const row = await first(
    sql
      .prepare(
        `SELECT COUNT(*) AS n FROM members m
         WHERE m.account_id = ?1 AND m.role = 'owner'
           AND (SELECT COUNT(*) FROM members o WHERE o.group_id = m.group_id) > 1`,
      )
      .bind(accountId),
  );
  return !!row && int(row, 'n') > 0;
}

/**
 * Everything an account has, gone in one batch: the groups it is alone in, its place in any
 * other (its predictions go with it), its sessions, and the account itself.
 */
export function forgetAccount(sql: Sql, accountId: string): Statement[] {
  return [
    sql
      .prepare(
        `DELETE FROM groups WHERE id IN (SELECT group_id FROM members WHERE account_id = ?1)
           AND (SELECT COUNT(*) FROM members m WHERE m.group_id = groups.id) = 1`,
      )
      .bind(accountId),
    sql.prepare('DELETE FROM members WHERE account_id = ?1').bind(accountId),
    sql.prepare('DELETE FROM accounts WHERE id = ?1').bind(accountId),
  ];
}

/**
 * Parts names from their accounts and keeps what they predicted: the group's history stays
 * whole, and the person can claim the name again with an invitation. A name that never
 * predicted anything is only deleted. `where` picks the members, by its one parameter.
 */
export function partFromGroups(
  sql: Sql,
  where: 'id = ?1' | 'account_id = ?1',
  value: string,
): Statement[] {
  return [
    sql
      .prepare(
        `DELETE FROM members WHERE ${where}
           AND NOT EXISTS (SELECT 1 FROM predictions e WHERE e.member_id = members.id)`,
      )
      .bind(value),
    sql.prepare(`UPDATE members SET account_id = NULL, role = 'member' WHERE ${where}`).bind(value),
  ];
}

/**
 * An account idle too long: the groups it is alone in, its sessions and itself. Nobody asked
 * for this deletion, so its names and predictions stay in the groups others are in.
 */
export function forgetIdleAccount(sql: Sql, accountId: string): Statement[] {
  const [ownGroups, ...rest] = forgetAccount(sql, accountId);
  return [
    ...(ownGroups ? [ownGroups] : []),
    ...partFromGroups(sql, 'account_id = ?1', accountId),
    ...rest,
  ];
}

/** DELETE /me: the person's account and everything it holds, unless a group still needs it. */
export async function deleteMe(request: Request, env: Env): Promise<Response> {
  const who = await signedIn(request, env);
  if (await ownsGroupWithOthers(env.DB, who.account.id))
    throw new HttpError(409, 'Hand over or delete the groups you own first', 'owner-stays');
  await env.DB.batch(forgetAccount(env.DB, who.account.id));
  return new Response(null, { status: 204 });
}

/** The ids of accounts unused since `before`, at most a hundred at a time. */
export async function idleAccounts(sql: Sql, before: number): Promise<string[]> {
  const rows = await all(
    sql
      .prepare('SELECT id FROM accounts WHERE last_seen_at < ?1 ORDER BY last_seen_at LIMIT 100')
      .bind(before),
  );
  return rows.map((row) => text(row, 'id'));
}
