import { IDLE_YEARS } from '../../shared/config';
import { forgetAccount, partFromGroups } from './account';
import type { Env } from './env';
import { log } from './groups';
import { namesAdmin } from './official';
import { all, first, text, type Sql, type Statement } from './sql';

/** An account nobody signed in with for this long is deleted; leap years are never cut short. */
export const IDLE_ACCOUNT_MS = IDLE_YEARS * 365.25 * 24 * 60 * 60 * 1000;

/** Forgets the accounts whose time is up, at most a hundred at a time; never the site's admin. */
export async function forgetIdleAccounts(env: Env, now: number): Promise<void> {
  const rows = await all(
    env.DB.prepare(
      'SELECT id, google_sub FROM accounts WHERE last_seen_at < ?1 ORDER BY last_seen_at LIMIT 100',
    ).bind(now - IDLE_ACCOUNT_MS),
  );
  // One by one, so that a group passed on in this round may pass on again.
  for (const row of rows)
    if (!namesAdmin(env, text(row, 'google_sub')))
      await env.DB.batch(await forgetIdleAccount(env.DB, text(row, 'id')));
}

/**
 * Nobody asked for this deletion, so the account's nicknames and predictions stay in the groups
 * others are in. A group it owned passes to an admin (the first to have joined), or with none to
 * another member picked at random; with nobody else signed in it is deleted.
 */
async function forgetIdleAccount(sql: Sql, accountId: string): Promise<Statement[]> {
  const owned = await all(
    sql
      .prepare("SELECT group_id FROM members WHERE account_id = ?1 AND role = 'owner'")
      .bind(accountId),
  );
  const heirs: Statement[] = [];
  const over: Statement[] = [];
  for (const { group_id } of owned.map((row) => ({ group_id: text(row, 'group_id') }))) {
    const heir = await first(
      sql
        .prepare(
          `SELECT id, name FROM members
           WHERE group_id = ?1 AND account_id IS NOT NULL AND account_id <> ?2
           ORDER BY role <> 'admin', CASE role WHEN 'admin' THEN joined_at END, RANDOM() LIMIT 1`,
        )
        .bind(group_id, accountId),
    );
    if (!heir) {
      over.push(sql.prepare('DELETE FROM groups WHERE id = ?1').bind(group_id));
      continue;
    }
    heirs.push(
      sql.prepare("UPDATE members SET role = 'owner' WHERE id = ?1").bind(text(heir, 'id')),
      ...log(sql, group_id, null, 'owner.change', text(heir, 'name')),
    );
  }
  return [
    ...over,
    ...partFromGroups(sql, 'account_id = ?1', accountId),
    ...heirs,
    ...forgetAccount(sql, accountId),
  ];
}
