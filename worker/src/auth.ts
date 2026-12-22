import { can, isRole, type Action, type Role } from '../../shared/capabilities';
import { isSecret } from '../../shared/ids';
import type { Env } from './env';
import { HttpError } from './http';
import { keyed } from './pepper';
import { first, int, text } from './sql';

/** Who is asking: a signed-in account (a Google account, on any device). */
export interface Signed {
  /** The session token's hash: what rate limits count, never the address or the token. */
  tokenHash: string;
  account: { id: string };
}

/** Who is asking in one group: the account, and the member it is there. */
export interface Caller extends Signed {
  group: { id: string; name: string };
  member: { id: string; name: string; role: Role };
}

/** How often a session's "last seen" is written: at most once an hour, to spare writes. */
const SEEN_EVERY = 60 * 60 * 1000;

/** The signed-in account behind the bearer token in `Authorization`; 401 if none fits. */
export async function signedIn(request: Request, env: Env): Promise<Signed> {
  const sql = env.DB;
  const header = request.headers.get('Authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!isSecret(token)) throw new HttpError(401, 'Not signed in', 'unauthorized');
  const tokenHash = await keyed(env, token);
  const row = await first(
    sql
      .prepare(
        `SELECT s.seen_at, s.account_id
         FROM sessions s
         WHERE s.token_hash = ?1 AND s.expires_at > ?2`,
      )
      .bind(tokenHash, Date.now()),
  );
  if (!row) throw new HttpError(401, 'Not signed in', 'unauthorized');
  const now = Date.now();
  // Used now: the session, and the account, which keeps it from the deletion of idle ones.
  if (int(row, 'seen_at') < now - SEEN_EVERY)
    await sql.batch([
      sql.prepare('UPDATE sessions SET seen_at = ?1 WHERE token_hash = ?2').bind(now, tokenHash),
      sql
        .prepare('UPDATE accounts SET last_seen_at = ?1 WHERE id = ?2')
        .bind(now, text(row, 'account_id')),
    ]);
  return { tokenHash, account: { id: text(row, 'account_id') } };
}

/** The caller of a group's request: signed in, and a member of that group; 401 if not both. */
export async function caller(request: Request, env: Env, groupId: string): Promise<Caller> {
  const sql = env.DB;
  const who = await signedIn(request, env);
  const row = await first(
    sql
      .prepare(
        `SELECT m.id AS member_id, m.name AS member_name, m.role, g.id AS group_id, g.name AS group_name
         FROM members m JOIN groups g ON g.id = m.group_id
         WHERE m.account_id = ?1 AND m.group_id = ?2`,
      )
      .bind(who.account.id, groupId),
  );
  if (!row) throw new HttpError(401, 'Not signed in', 'unauthorized');
  const role = row.role;
  if (!isRole(role)) throw new HttpError(500, 'Bad stored data');
  return {
    ...who,
    group: { id: text(row, 'group_id'), name: text(row, 'group_name') },
    member: { id: text(row, 'member_id'), name: text(row, 'member_name'), role },
  };
}

/** Refuses an action the caller's role may not do (`shared/capabilities.ts`). */
export function allow(who: Caller, action: Action): void {
  if (!can(who.member.role, action)) throw new HttpError(403, 'Not allowed', 'forbidden');
}
