import { REPORT_DAYS } from '../../shared/reports';
import { ERROR_DAYS } from '../../shared/site';
import { dayOfUse, USE_KEEP_DAYS } from '../../shared/usage';
import type { Env } from './env';
import { forgetIdleAccount, idleAccounts, ownsGroupWithOthers } from './account';

const DAY_MS = 24 * 60 * 60 * 1000;

/** An account nobody signed in with for this long is deleted. */
export const IDLE_ACCOUNT_MS = 730 * DAY_MS;

/**
 * Deletes everything whose time is up, on the Worker's schedule (`wrangler.jsonc`, every ten
 * minutes), so nothing waits on a request to go and nobody has to remember it: expired
 * sessions, sign-ins under way and one-time codes, rate-limit counters when their window
 * ends, what the admin said once it is over, old errors of the server and the site, old
 * problem reports, old
 * days' counts of use, and accounts idle for 24 months (never one that owns a group others are in);
 * its names and predictions stay in its groups.
 */
export async function cleanUp(env: Env, now: number = Date.now()): Promise<void> {
  const sql = env.DB;
  await sql.batch([
    sql.prepare('DELETE FROM sessions WHERE expires_at < ?1').bind(now),
    sql.prepare('DELETE FROM sign_ins WHERE expires_at < ?1').bind(now),
    sql.prepare('DELETE FROM login_codes WHERE expires_at < ?1').bind(now),
    sql.prepare('DELETE FROM counters WHERE until < ?1').bind(now),
    sql.prepare('DELETE FROM site_state WHERE until < ?1').bind(now),
    sql.prepare('DELETE FROM server_errors WHERE last_at < ?1').bind(now - ERROR_DAYS * DAY_MS),
    sql.prepare('DELETE FROM device_errors WHERE last_at < ?1').bind(now - ERROR_DAYS * DAY_MS),
    sql.prepare('DELETE FROM reports WHERE at < ?1').bind(now - REPORT_DAYS * DAY_MS),
    sql.prepare('DELETE FROM uses WHERE day < ?1').bind(dayOfUse(now - USE_KEEP_DAYS * DAY_MS)),
  ]);
  for (const id of await idleAccounts(sql, now - IDLE_ACCOUNT_MS))
    if (!(await ownsGroupWithOthers(sql, id))) await sql.batch(forgetIdleAccount(sql, id));
}
