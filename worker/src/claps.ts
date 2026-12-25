import { CLAPS_MAX, CLAPS_MS, parseApplause } from '../../shared/claps';
import { allow, caller } from './auth';
import type { Env } from './env';
import { body, writer } from './groups';
import { HttpError, json } from './http';
import { all, first, int, text, type Sql } from './sql';

/** Applause at the end of a final's ceremony: a total for each member while it lasts, never who clapped. */

async function total(sql: Sql, groupId: string, year: number): Promise<Response> {
  const rows = await all(
    sql
      .prepare('SELECT member_id, n FROM claps WHERE group_id = ?1 AND year = ?2 AND until > ?3')
      .bind(groupId, year, Date.now()),
  );
  return json({
    claps: Object.fromEntries(rows.map((row) => [text(row, 'member_id'), int(row, 'n')])),
  });
}

/** GET /groups/:id/years/:year/claps */
export async function readClaps(
  request: Request,
  env: Env,
  groupId: string,
  year: number,
): Promise<Response> {
  allow(await caller(request, env, groupId), 'group.read');
  return total(env.DB, groupId, year);
}

/** POST /groups/:id/years/:year/claps: a few claps at once, from anyone in the group. */
export async function clap(
  request: Request,
  env: Env,
  groupId: string,
  year: number,
): Promise<Response> {
  const sql = env.DB;
  allow(await writer(request, env, groupId), 'group.read');
  const { to, n } = await body(request, parseApplause);
  const over = await first(
    sql
      .prepare(
        `SELECT COUNT(*) AS n FROM official_stages
         WHERE year = ?1 AND stage = 'final' AND result IS NOT NULL`,
      )
      .bind(year),
  );
  if (!over || int(over, 'n') === 0) throw new HttpError(404, 'No ceremony yet', 'not-found');
  const now = Date.now();
  // Someone who left the group a moment ago is passed over: the row is made from the member.
  await sql.batch(
    to.map((member) =>
      sql
        .prepare(
          `INSERT INTO claps (group_id, year, member_id, n, until)
           SELECT group_id, ?2, id, ?3, ?7 FROM members WHERE id = ?4 AND group_id = ?1
           ON CONFLICT (group_id, year, member_id) DO UPDATE SET
             n = MIN(CASE WHEN until > ?6 THEN n ELSE 0 END + excluded.n, ?5),
             until = excluded.until`,
        )
        .bind(groupId, year, n, member, CLAPS_MAX, now, now + CLAPS_MS),
    ),
  );
  return total(sql, groupId, year);
}
