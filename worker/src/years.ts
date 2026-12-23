import { LIMITS } from '../../shared/config';
import { parseMoved } from '../../shared/groups';
import { newId } from '../../shared/ids';
import { freePiece } from '../../shared/pieces';
import {
  isCompleteEntry,
  isStage,
  MAX_GROUP_YEARS,
  parseEntry,
  parseResult,
  parseSetResult,
  parseStageSetup,
  parseYearInfo,
  qualifierCount,
  STAGES,
  type Entry,
  type Stage,
  type StageSetup,
  type StageView,
  type YearInfo,
  type YearView,
} from '../../shared/years';
import { allow, caller, type Caller } from './auth';
import type { Env } from './env';
import { body, log, view, writer } from './groups';
import { HttpError, json, readJson } from './http';
import { all, first, int, text, textOrNull, type Row, type Sql } from './sql';

/**
 * A group's years (SERVER.md, part 3): managers set each stage's countries and lock; every
 * member saves their own prediction until the lock. Before it, a member sees only their own
 * prediction and who has finished; after it, everyone's. The lock is the server's clock.
 */

function parseStored<T>(raw: string, parse: (value: unknown) => T | undefined): T {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new HttpError(500, 'Bad stored data');
  }
  const parsed = parse(value);
  if (parsed === undefined) throw new HttpError(500, 'Bad stored data');
  return parsed;
}

function stageOf(row: Row): Stage {
  const stage = row.stage;
  if (!isStage(stage)) throw new HttpError(500, 'Bad stored data');
  return stage;
}

function setupOf(row: Row): StageSetup {
  const stage = stageOf(row);
  const countries = parseStored(text(row, 'countries'), (value) => value);
  const setup = parseStageSetup(stage, {
    countries,
    lockAt: int(row, 'lock_at'),
    joker: int(row, 'joker') === 1,
  });
  if (!setup) throw new HttpError(500, 'Bad stored data');
  return setup;
}

interface StoredStage {
  stage: Stage;
  setup: StageSetup;
  result: string[] | null;
}

function stagesOf(rows: Row[]): StoredStage[] {
  return rows
    .map((row) => {
      const stage = stageOf(row);
      const setup = setupOf(row);
      const raw = row.result;
      const result =
        typeof raw === 'string'
          ? parseStored(raw, (value) => parseResult(stage, value, setup.countries))
          : null;
      return { stage, setup, result };
    })
    .sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage));
}

async function stages(sql: Sql, groupId: string, year: number) {
  return stagesOf(
    await all(
      sql
        .prepare(
          'SELECT stage, countries, lock_at, joker, result FROM stages WHERE group_id = ?1 AND year = ?2',
        )
        .bind(groupId, year),
    ),
  );
}

function infoOf(row: Row): YearInfo {
  const info = parseYearInfo({
    hostCountry: textOrNull(row, 'host_country'),
    date: textOrNull(row, 'final_date'),
    season: int(row, 'season') === 1,
    runningOrder: parseStored(text(row, 'running_order'), (value) => value),
  });
  if (!info) throw new HttpError(500, 'Bad stored data');
  return info;
}

/**
 * The group's years as `me` may see them, newest first, or the one asked for: three reads
 * however many years there are.
 */
async function yearViews(
  sql: Sql,
  groupId: string,
  me: string,
  only: number | null = null,
): Promise<YearView[]> {
  const now = Date.now();
  const of = (query: string) =>
    all(
      sql.prepare(`${query} WHERE group_id = ?1 AND (?2 IS NULL OR year = ?2)`).bind(groupId, only),
    );
  const [stageRows, entryRows, infoRows] = await Promise.all([
    of('SELECT year, stage, countries, lock_at, joker, result FROM stages'),
    of('SELECT year, stage, member_id, body, complete FROM entries'),
    of('SELECT year, host_country, final_date, season, running_order FROM years'),
  ]);
  const listed = [...new Set(stageRows.map((row) => int(row, 'year')))].sort((a, b) => b - a);
  return (only === null ? listed : [only]).map((year) => {
    const here = (row: Row) => int(row, 'year') === year;
    const entries = entryRows.filter(here);
    const info = infoRows.find(here);
    return {
      year,
      now,
      info: info ? infoOf(info) : null,
      stages: stagesOf(stageRows.filter(here)).map((stored) => stageView(stored, entries, me, now)),
    };
  });
}

/** A stage as `me` may see it: everyone's predictions once it is locked, else one's own. */
function stageView(
  { stage, setup, result }: StoredStage,
  rows: Row[],
  me: string,
  now: number,
): StageView {
  const locked = now >= setup.lockAt;
  const mine = rows.filter((row) => stageOf(row) === stage);
  return {
    stage,
    ...setup,
    locked,
    done: mine.filter((row) => int(row, 'complete') === 1).map((row) => text(row, 'member_id')),
    entries: mine
      .filter((row) => locked || text(row, 'member_id') === me)
      .map((row) => ({
        member: text(row, 'member_id'),
        entry: parseStored(text(row, 'body'), (value) => parseEntry(stage, value, setup)),
      })),
    result,
  };
}

async function yearView(sql: Sql, groupId: string, year: number, me: string): Promise<YearView> {
  const [found] = await yearViews(sql, groupId, me, year);
  return found ?? { year, now: Date.now(), info: null, stages: [] };
}

/** GET /groups/:id/games: the group and all its years at once, for the viewing screens. */
export async function readGames(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await caller(request, env, groupId);
  allow(who, 'group.read');
  const [group, years] = await Promise.all([
    view(env.DB, groupId, who.group.name, who.member.id),
    yearViews(env.DB, groupId, who.member.id),
  ]);
  return json({ group, years });
}

/** PUT /groups/:id/years/:year: the year's details, set by a manager; set again, replaced. */
export async function setYear(
  request: Request,
  env: Env,
  groupId: string,
  year: number,
): Promise<Response> {
  const sql = env.DB;
  const who = await writer(request, env, groupId);
  allow(who, 'settings.write');
  const info = await body(request, parseYearInfo);
  // Details belong to a year the group plays: its stages come first, and are capped.
  if (!(await stages(sql, groupId, year)).length)
    throw new HttpError(404, 'No such year', 'not-found');
  await sql.batch([
    sql
      .prepare(
        `INSERT INTO years (group_id, year, host_country, final_date, season, running_order)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT (group_id, year) DO UPDATE SET
           host_country = excluded.host_country, final_date = excluded.final_date,
           season = excluded.season, running_order = excluded.running_order`,
      )
      .bind(
        groupId,
        year,
        info.hostCountry,
        info.date,
        info.season ? 1 : 0,
        JSON.stringify(info.runningOrder),
      ),
    ...log(sql, groupId, who.member.name, 'year.set', String(year)),
  ]);
  return json(await yearView(sql, groupId, year, who.member.id));
}

export async function listYears(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await caller(request, env, groupId);
  allow(who, 'group.read');
  const rows = await all(
    env.DB.prepare('SELECT DISTINCT year FROM stages WHERE group_id = ?1 ORDER BY year DESC').bind(
      groupId,
    ),
  );
  return json({ years: rows.map((row) => int(row, 'year')) });
}

export async function readYear(
  request: Request,
  env: Env,
  groupId: string,
  year: number,
): Promise<Response> {
  const who = await caller(request, env, groupId);
  allow(who, 'group.read');
  return json(await yearView(env.DB, groupId, year, who.member.id));
}

/** A prediction kept within a stage whose countries changed: what still fits stays. */
function refit(entry: Entry, setup: StageSetup): Entry {
  const field = new Set(setup.countries);
  if ('order' in entry) {
    const joker = setup.joker && entry.joker && field.has(entry.joker) ? entry.joker : null;
    return { order: entry.order.filter((id) => field.has(id)), joker };
  }
  const picks = entry.picks.filter((id) => field.has(id)).slice(0, qualifierCount(setup.countries));
  const reserve =
    entry.reserve && field.has(entry.reserve) && !picks.includes(entry.reserve)
      ? entry.reserve
      : null;
  return { picks, reserve };
}

export async function setStage(
  request: Request,
  env: Env,
  groupId: string,
  year: number,
  stage: Stage,
): Promise<Response> {
  const sql = env.DB;
  const who = await writer(request, env, groupId);
  allow(who, 'settings.write');
  const setup = await body(request, (value) => parseStageSetup(stage, value));
  const now = Date.now();
  const before = (await stages(sql, groupId, year)).find((s) => s.stage === stage)?.setup;
  if (!before) {
    const counted = await first(
      sql
        .prepare('SELECT COUNT(DISTINCT year) AS n FROM stages WHERE group_id = ?1 AND year != ?2')
        .bind(groupId, year),
    );
    if (counted && int(counted, 'n') >= MAX_GROUP_YEARS)
      throw new HttpError(409, 'The group has too many years', 'group-full');
  }
  // Once predictions are shown, the countries they were made on stay as they were.
  const moved = before && before.countries.join() !== setup.countries.join();
  if (before && moved && now >= before.lockAt)
    throw new HttpError(409, 'The stage is locked', 'locked');
  const refits = moved
    ? (
        await all(
          sql
            .prepare(
              'SELECT member_id, body FROM entries WHERE group_id = ?1 AND year = ?2 AND stage = ?3',
            )
            .bind(groupId, year, stage),
        )
      ).map((row) => {
        const old = parseStored(text(row, 'body'), (value) => parseEntry(stage, value, before));
        const entry = refit(old, setup);
        return sql
          .prepare(
            `UPDATE entries SET body = ?1, complete = ?2
             WHERE group_id = ?3 AND year = ?4 AND stage = ?5 AND member_id = ?6`,
          )
          .bind(
            JSON.stringify(entry),
            isCompleteEntry(entry, setup.countries) ? 1 : 0,
            groupId,
            year,
            stage,
            text(row, 'member_id'),
          );
      })
    : [];
  await sql.batch([
    sql
      .prepare(
        `INSERT INTO stages (group_id, year, stage, countries, lock_at, joker)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT (group_id, year, stage) DO UPDATE SET
           countries = excluded.countries, lock_at = excluded.lock_at, joker = excluded.joker`,
      )
      .bind(
        groupId,
        year,
        stage,
        JSON.stringify(setup.countries),
        setup.lockAt,
        setup.joker ? 1 : 0,
      ),
    ...refits,
    ...log(sql, groupId, who.member.name, 'stage.set', `${year} ${stage}`),
  ]);
  return json(await yearView(sql, groupId, year, who.member.id));
}

export async function removeStage(
  request: Request,
  env: Env,
  groupId: string,
  year: number,
  stage: Stage,
): Promise<Response> {
  const sql = env.DB;
  const who = await writer(request, env, groupId);
  allow(who, 'settings.write');
  await sql.batch([
    sql
      .prepare('DELETE FROM stages WHERE group_id = ?1 AND year = ?2 AND stage = ?3')
      .bind(groupId, year, stage),
    ...log(sql, groupId, who.member.name, 'stage.remove', `${year} ${stage}`),
  ]);
  return json(await yearView(sql, groupId, year, who.member.id));
}

/**
 * Closes a stage now, by the server's clock: a manager does it when the results start to be
 * read. A stage already closed stays as it was.
 */
export async function closeStage(
  request: Request,
  env: Env,
  groupId: string,
  year: number,
  stage: Stage,
): Promise<Response> {
  const sql = env.DB;
  const who = await writer(request, env, groupId);
  allow(who, 'settings.write');
  const setup = (await stages(sql, groupId, year)).find((s) => s.stage === stage)?.setup;
  if (!setup) throw new HttpError(404, 'No such stage', 'not-found');
  await sql.batch([
    sql
      .prepare(
        'UPDATE stages SET lock_at = MIN(lock_at, ?1) WHERE group_id = ?2 AND year = ?3 AND stage = ?4',
      )
      .bind(Date.now(), groupId, year, stage),
    ...log(sql, groupId, who.member.name, 'stage.close', `${year} ${stage}`),
  ]);
  return json(await yearView(sql, groupId, year, who.member.id));
}

/**
 * The official result of a stage, by a manager, once it has closed: before that, a result
 * would be there for everyone to copy. Sent again, it replaces the last; null takes it back.
 */
export async function setResult(
  request: Request,
  env: Env,
  groupId: string,
  year: number,
  stage: Stage,
): Promise<Response> {
  const sql = env.DB;
  const who = await writer(request, env, groupId);
  allow(who, 'results.write');
  const setup = (await stages(sql, groupId, year)).find((s) => s.stage === stage)?.setup;
  if (!setup) throw new HttpError(404, 'No such stage', 'not-found');
  if (Date.now() < setup.lockAt)
    throw new HttpError(409, 'Close the predictions first', 'not-closed');
  const { result } = await body(request, (value) => parseSetResult(stage, value, setup.countries));
  await sql.batch([
    sql
      .prepare('UPDATE stages SET result = ?1 WHERE group_id = ?2 AND year = ?3 AND stage = ?4')
      .bind(result ? JSON.stringify(result) : null, groupId, year, stage),
    ...log(sql, groupId, who.member.name, 'result.set', `${year} ${stage}`),
  ]);
  return json(await yearView(sql, groupId, year, who.member.id));
}

export async function saveEntry(
  request: Request,
  env: Env,
  groupId: string,
  year: number,
  stage: Stage,
): Promise<Response> {
  const sql = env.DB;
  const who: Caller = await writer(request, env, groupId);
  allow(who, 'entry.write');
  const setup = (await stages(sql, groupId, year)).find((s) => s.stage === stage)?.setup;
  if (!setup) throw new HttpError(404, 'No such stage', 'not-found');
  const raw = await readJson(request, LIMITS.bodyBytes);
  if (Date.now() >= setup.lockAt) throw new HttpError(409, 'The stage is locked', 'locked');
  const entry = parseEntry(stage, raw, setup);
  if (!entry) throw new HttpError(400, 'Bad request', 'bad-request');
  await sql
    .prepare(
      `INSERT INTO entries (group_id, year, stage, member_id, body, complete, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       ON CONFLICT (group_id, year, stage, member_id) DO UPDATE SET
         body = excluded.body, complete = excluded.complete, updated_at = excluded.updated_at`,
    )
    .bind(
      groupId,
      year,
      stage,
      who.member.id,
      JSON.stringify(entry),
      isCompleteEntry(entry, setup.countries) ? 1 : 0,
      Date.now(),
    )
    .run();
  return json(await yearView(sql, groupId, year, who.member.id));
}

/**
 * POST /groups/:id/years/:year/entries: one person's predictions, moved in by a manager from a
 * game that was played on their device. It only ever fills in: a prediction the group has
 * stays, and a name another account holds is refused, since that person saves their own.
 * A name the group does not know yet joins it, waiting for its person.
 */
export async function moveEntries(
  request: Request,
  env: Env,
  groupId: string,
  year: number,
): Promise<Response> {
  const sql = env.DB;
  const who = await writer(request, env, groupId);
  allow(who, 'settings.write');
  const found = await stages(sql, groupId, year);
  if (!found.length) throw new HttpError(404, 'No such year', 'not-found');
  const setups = new Map(found.map((s) => [s.stage, s.setup]));
  const moved = await body(request, (value) => parseMoved(value, setups));
  const people = await all(
    sql
      .prepare('SELECT id, name, account_id, piece FROM members WHERE group_id = ?1')
      .bind(groupId),
  );
  const held = people.find((row) => text(row, 'name') === moved.name);
  if (held && textOrNull(held, 'account_id') !== null && text(held, 'id') !== who.member.id)
    throw new HttpError(409, 'This name is taken', 'name-taken');
  if (!held && people.length >= LIMITS.membersPerGroup)
    throw new HttpError(409, 'The group is full', 'group-full');
  const memberId = held ? text(held, 'id') : newId();
  const now = Date.now();
  await sql.batch([
    ...(held
      ? []
      : [
          sql
            .prepare(
              "INSERT INTO members (id, group_id, name, role, joined_at, piece) VALUES (?1, ?2, ?3, 'member', ?4, ?5)",
            )
            .bind(
              memberId,
              groupId,
              moved.name,
              now,
              freePiece(people.map((row) => textOrNull(row, 'piece'))),
            ),
        ]),
    ...moved.entries.map(({ stage, entry }) =>
      sql
        .prepare(
          `INSERT OR IGNORE INTO entries (group_id, year, stage, member_id, body, complete, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
        )
        .bind(
          groupId,
          year,
          stage,
          memberId,
          JSON.stringify(entry),
          isCompleteEntry(entry, setups.get(stage)?.countries ?? []) ? 1 : 0,
          now,
        ),
    ),
    ...log(sql, groupId, who.member.name, 'entries.move', moved.name),
  ]);
  return json(await yearView(sql, groupId, year, who.member.id));
}
