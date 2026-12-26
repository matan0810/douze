import {
  ERRORS_SHOWN,
  MESSAGE_DAYS,
  parseBrake,
  parseHandover,
  parseMessage,
  parseOnStage,
  SONG_MS,
  type Overview,
} from '../../shared/site';
import { parseDeviceError } from '../../shared/deviceErrors';
import { record } from '../../shared/json';
import { isStage, isYear, QUALIFIERS } from '../../shared/years';
import type { Env } from './env';
import { body, log as groupLog } from './groups';
import { HttpError, json } from './http';
import { admin, adminWrites, log, publishedStage } from './official';
import { clearState, setState, stateNow } from './site';
import { all, asRow, first, int, text, type Sql } from './sql';
import { readUses } from './uses';

/**
 * The site as a whole, for its admin (issue #10): numbers with no names, what everyone is
 * told, and what to do when something goes wrong. Every handler asks who is calling, first.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** The newest published year: how many groups predicted in it, and how many predictions are finished. */
async function newestYear(sql: Sql): Promise<Overview['year']> {
  const newest = await first(sql.prepare('SELECT MAX(year) AS year FROM official_years'));
  const year = newest?.year;
  if (!isYear(year)) return null;
  const [playing, finished] = await Promise.all([
    first(
      sql
        .prepare('SELECT COUNT(DISTINCT group_id) AS n FROM predictions WHERE year = ?1')
        .bind(year),
    ),
    // Counted by the database: reading every prediction here would cost the Worker its time.
    // The rule is `isCompleteEntry` (shared/years.ts), and a test holds the two together.
    all(
      sql
        .prepare(
          `SELECT s.stage, COUNT(p.member_id) AS n
           FROM official_stages s LEFT JOIN predictions p
             ON p.year = s.year AND p.stage = s.stage AND CASE s.stage
               WHEN 'final' THEN
                 json_array_length(p.body, '$.order') >= json_array_length(s.countries)
               ELSE json_array_length(p.body, '$.picks')
                   >= MIN(${QUALIFIERS}, json_array_length(s.countries) - 1)
                 AND json_extract(p.body, '$.reserve') IS NOT NULL
             END
           WHERE s.year = ?1 GROUP BY s.stage ORDER BY s.stage DESC`,
        )
        .bind(year),
    ),
  ]);
  return {
    year,
    groups: playing ? int(playing, 'n') : 0,
    finished: finished.flatMap((row) =>
      isStage(row.stage) ? [{ stage: row.stage, n: int(row, 'n') }] : [],
    ),
  };
}

/** Everything the admin sees of the site, and what every change here answers with. */
async function overview(env: Env): Promise<Response> {
  const sql = env.DB;
  const [state, totals, year, uses, errors, deviceErrors] = await Promise.all([
    stateNow(sql),
    sql
      .prepare(
        'SELECT (SELECT COUNT(*) FROM groups) AS groups, (SELECT COUNT(*) FROM accounts) AS accounts',
      )
      .all(),
    newestYear(sql),
    readUses(sql),
    all(
      sql
        .prepare(
          'SELECT path, kind, count, last_at FROM server_errors ORDER BY last_at DESC LIMIT ?1',
        )
        .bind(ERRORS_SHOWN),
    ),
    all(
      sql.prepare('SELECT * FROM device_errors ORDER BY last_at DESC LIMIT ?1').bind(ERRORS_SHOWN),
    ),
  ]);
  const counted = asRow(totals.results[0]) ?? {};
  const bytes = asRow(totals.meta)?.size_after;
  return json({
    ...state,
    groups: int(counted, 'groups'),
    accounts: int(counted, 'accounts'),
    year,
    uses,
    bytes: typeof bytes === 'number' ? bytes : null,
    version: env.VERSION ?? null,
    deployedAt: Number(env.DEPLOYED_AT) || null,
    errors: errors.map((row) => ({
      path: text(row, 'path'),
      kind: text(row, 'kind'),
      count: int(row, 'count'),
      lastAt: int(row, 'last_at'),
    })),
    deviceErrors: deviceErrors.flatMap(({ version, screen, kind, place, ...row }) => {
      const failure = parseDeviceError({ version, screen, kind, place });
      return failure ? [{ ...failure, count: int(row, 'count'), lastAt: int(row, 'last_at') }] : [];
    }),
  } satisfies Overview);
}

/** GET /admin */
export async function readOverview(request: Request, env: Env): Promise<Response> {
  await admin(request, env);
  return overview(env);
}

/** PUT /admin/message: one line at the top of the site for everyone, until its time. */
export async function setMessage(request: Request, env: Env): Promise<Response> {
  const sql = await adminWrites(request, env);
  const message = await body(request, parseMessage);
  const now = Date.now();
  if (message.until <= now || message.until > now + MESSAGE_DAYS * DAY_MS)
    throw new HttpError(400, 'A message ends soon, and not in the past', 'bad-request');
  await sql.batch([
    setState(sql, 'message', message, message.until),
    ...log(sql, 'message.set', ''),
  ]);
  return overview(env);
}

/** DELETE /admin/message */
export async function clearMessage(request: Request, env: Env): Promise<Response> {
  const sql = await adminWrites(request, env);
  await sql.batch([clearState(sql, 'message'), ...log(sql, 'message.clear', '')]);
  return overview(env);
}

/**
 * PUT /admin/song: the song being performed in the final, which planning mode moves to on
 * every phone; `{ year, country: null }` once the songs are over. The log has when the songs
 * started and ended, not each of them.
 */
export async function setSong(request: Request, env: Env): Promise<Response> {
  const sql = await adminWrites(request, env);
  const wanted = await body(request, (value) => {
    const json = record(value, ['year', 'country']);
    if (json?.country !== null) return parseOnStage(value);
    return isYear(json.year) ? { year: json.year, country: null } : undefined;
  });
  const { song } = (await stateNow(sql)).news;
  if (wanted.country === null) {
    await sql.batch([clearState(sql, 'song'), ...(song ? log(sql, 'songs.end', wanted.year) : [])]);
    return overview(env);
  }
  const final = await publishedStage(sql, wanted.year, 'final');
  if (Date.now() >= final.lockAt) throw new HttpError(409, 'Predictions have closed', 'locked');
  if (!final.countries.includes(wanted.country))
    throw new HttpError(400, 'Not a finalist', 'bad-request');
  await sql.batch([
    setState(sql, 'song', wanted, Date.now() + SONG_MS),
    ...(song ? [] : log(sql, 'songs.start', wanted.year)),
  ]);
  return overview(env);
}

/** PUT /admin/pause: stops new groups, or signing in, and lets them go on again. */
export async function setPause(request: Request, env: Env): Promise<Response> {
  const sql = await adminWrites(request, env);
  const { what, paused } = await body(request, parseBrake);
  await sql.batch([
    paused ? setState(sql, `pause.${what}`, true, null) : clearState(sql, `pause.${what}`),
    ...log(sql, `${what}.${paused ? 'pause' : 'resume'}`, ''),
  ]);
  return overview(env);
}

/**
 * POST /admin/owner: a group whose owner is lost goes to another of its members, named by the
 * code their own settings show: nothing here tells the admin who is in a group. Whoever
 * owned it stays in it as a player.
 */
export async function handOver(request: Request, env: Env): Promise<Response> {
  const sql = await adminWrites(request, env);
  const { group, code } = await body(request, parseHandover);
  const member = await first(
    sql
      .prepare(
        `SELECT m.id, m.name, m.role FROM members m JOIN accounts a ON a.id = m.account_id
         WHERE m.group_id = ?1 AND substr(a.google_sub, 1, 12) = ?2`,
      )
      .bind(group, code.replaceAll('-', '')),
  );
  if (!member) throw new HttpError(404, 'No such member in this group', 'not-found');
  if (member.role !== 'owner')
    await sql.batch([
      sql
        .prepare("UPDATE members SET role = 'member' WHERE group_id = ?1 AND role = 'owner'")
        .bind(group),
      sql.prepare("UPDATE members SET role = 'owner' WHERE id = ?1").bind(text(member, 'id')),
      sql.prepare('UPDATE groups SET offered_to = NULL WHERE id = ?1').bind(group),
      ...groupLog(sql, group, null, 'owner.change', text(member, 'name')),
      ...log(sql, 'group.handover', group),
    ]);
  return overview(env);
}
