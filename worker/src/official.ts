import { LIMITS } from '../../shared/config';
import {
  OFFICIAL_LOG_SHOWN,
  parseDraft,
  parseOfficialDetails,
  type OfficialAction,
  type OfficialDetails,
  type OfficialDraft,
  type OfficialSetup,
  type OfficialYear,
} from '../../shared/official';
import { isAccountCode } from '../../shared/site';
import {
  isStage,
  isYearOver,
  MAX_YEARS,
  parseResult,
  parseSetResult,
  parseStageSetup,
  parseYearDetails,
  STAGES,
  type Stage,
  type YearDetails,
} from '../../shared/years';
import { accountCode } from './account';
import { signedIn, type Signed } from './auth';
import type { Env } from './env';
import { body } from './groups';
import { HttpError, json } from './http';
import { hit } from './rate';
import { clearState } from './site';
import { all, first, int, text, textOrNull, type Row, type Sql, type Statement } from './sql';

/**
 * The official years (issue #10): the site's admin enters a year once, saves it as a draft,
 * and publishes it, and every group plays it from then on. Closing a stage and entering its
 * result are the admin's too, for every group at once.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

// --- Reading what is stored ---

export function parseStored<T>(raw: string, parse: (value: unknown) => T | undefined): T {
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

export function stageOf(row: Row): Stage {
  const stage = row.stage;
  if (!isStage(stage)) throw new HttpError(500, 'Bad stored data');
  return stage;
}

export interface StoredStage extends OfficialSetup {
  stage: Stage;
  result: string[] | null;
}

/** Rows of `official_stages`, checked, in the stages' own order. */
export function stagesOf(rows: Row[]): StoredStage[] {
  return rows
    .map((row) => {
      const stage = stageOf(row);
      const setup = parseStored(text(row, 'countries'), (countries) =>
        parseStageSetup(stage, { countries, lockAt: int(row, 'lock_at'), joker: false }),
      );
      const { countries, lockAt } = setup;
      const raw = textOrNull(row, 'result');
      const result =
        raw === null ? null : parseStored(raw, (value) => parseResult(stage, value, countries));
      return { stage, countries, lockAt, result };
    })
    .sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage));
}

/** A row of `official_years`, checked. */
export function detailsOf(row: Row): YearDetails {
  return parseStored(text(row, 'running_order'), (runningOrder) =>
    parseYearDetails({
      hostCountry: textOrNull(row, 'host_country'),
      date: textOrNull(row, 'final_date'),
      runningOrder,
    }),
  );
}

/** The same with the countries of the year, which the admin alone is sent. */
function officialDetailsOf(row: Row): OfficialDetails {
  return parseStored(text(row, 'countries'), (countries) =>
    parseOfficialDetails({ ...detailsOf(row), countries }),
  );
}

// --- Who may ---

/** Whether an identity (the keyed hash of Google's id) is the one the Worker's secret names. */
export function namesAdmin(env: Env, identity: string): boolean {
  const wanted = env.ADMIN_ACCOUNT?.trim() ?? '';
  return isAccountCode(wanted) && accountCode(identity) === wanted;
}

/** Whether an account is the site's admin. */
export async function isAdmin(env: Env, accountId: string): Promise<boolean> {
  const row = await first(
    env.DB.prepare('SELECT google_sub FROM accounts WHERE id = ?1').bind(accountId),
  );
  return !!row && namesAdmin(env, text(row, 'google_sub'));
}

export async function admin(request: Request, env: Env): Promise<Signed> {
  const who = await signedIn(request, env);
  if (!(await isAdmin(env, who.account.id))) throw new HttpError(403, 'Not allowed', 'forbidden');
  return who;
}

/** A write by the admin, counted against the write limit like anyone's. */
export async function adminWrites(request: Request, env: Env): Promise<Sql> {
  const who = await admin(request, env);
  await hit(env, 'write', who.tokenHash, LIMITS.writesPerMinute, 60);
  return env.DB;
}

export function log(
  sql: Sql,
  action: OfficialAction,
  subject: number | string,
  stage?: Stage,
): Statement[] {
  const now = Date.now();
  return [
    sql
      .prepare('INSERT INTO official_log (at, action, subject) VALUES (?1, ?2, ?3)')
      .bind(now, action, stage ? `${subject} ${stage}` : String(subject)),
    sql
      .prepare(
        `DELETE FROM official_log WHERE at < ?1 OR id NOT IN
           (SELECT id FROM official_log ORDER BY id DESC LIMIT ?2)`,
      )
      .bind(now - LIMITS.auditDays * DAY_MS, LIMITS.auditEntries),
  ];
}

// --- The admin's screen ---

/** Everything the admin sees, and what every change answers with. */
async function everything(sql: Sql): Promise<Response> {
  const now = Date.now();
  const [years, stages, drafts, groups] = await Promise.all([
    all(
      sql.prepare(
        'SELECT year, host_country, final_date, running_order, countries FROM official_years',
      ),
    ),
    all(sql.prepare('SELECT year, stage, countries, lock_at, result FROM official_stages')),
    all(sql.prepare('SELECT year, body FROM official_drafts')),
    first(sql.prepare('SELECT COUNT(*) AS n FROM groups')),
  ]);
  const listed = [...new Set([...years, ...drafts].map((row) => int(row, 'year')))];
  return json({
    groups: groups ? int(groups, 'n') : 0,
    years: listed
      .sort((a, b) => b - a)
      .map((year): OfficialYear => {
        const here = (row: Row) => int(row, 'year') === year;
        const row = years.find(here);
        const draft = drafts.find(here);
        return {
          year,
          published: row
            ? {
                details: officialDetailsOf(row),
                stages: stagesOf(stages.filter(here)).map((stage) => ({
                  ...stage,
                  locked: now >= stage.lockAt,
                })),
              }
            : null,
          draft: draft ? parseStored(text(draft, 'body'), parseDraft) : null,
        };
      }),
  });
}

/** GET /official: every official year, published and drafted. */
export async function readOfficial(request: Request, env: Env): Promise<Response> {
  await admin(request, env);
  return everything(env.DB);
}

/** GET /official/log: what the admin did, newest first. */
export async function readOfficialLog(request: Request, env: Env): Promise<Response> {
  await admin(request, env);
  const rows = await all(
    env.DB.prepare('SELECT at, action, subject FROM official_log ORDER BY id DESC LIMIT ?1').bind(
      OFFICIAL_LOG_SHOWN,
    ),
  );
  return json(
    rows.map((row) => ({
      at: int(row, 'at'),
      action: text(row, 'action'),
      subject: text(row, 'subject'),
    })),
  );
}

async function published(sql: Sql, year: number): Promise<StoredStage[] | undefined> {
  const row = await first(
    sql.prepare('SELECT year FROM official_years WHERE year = ?1').bind(year),
  );
  if (!row) return undefined;
  return stagesOf(
    await all(
      sql
        .prepare('SELECT stage, countries, lock_at, result FROM official_stages WHERE year = ?1')
        .bind(year),
    ),
  );
}

/** The stages of a year that can still change, or undefined for one not published yet. */
async function changeable(sql: Sql, year: number): Promise<StoredStage[] | undefined> {
  const stages = await published(sql, year);
  if (stages && isYearOver(stages)) throw new HttpError(409, 'The year is over', 'year-over');
  return stages;
}

/** PUT /official/:year: saves a draft. No group sees anything yet. */
export async function saveDraft(request: Request, env: Env, year: number): Promise<Response> {
  const sql = await adminWrites(request, env);
  const draft = await body(request, parseDraft);
  await changeable(sql, year);
  const others = await first(
    sql
      .prepare(
        `SELECT COUNT(*) AS n FROM
           (SELECT year FROM official_years UNION SELECT year FROM official_drafts)
         WHERE year != ?1`,
      )
      .bind(year),
  );
  if (others && int(others, 'n') >= MAX_YEARS)
    throw new HttpError(409, 'Too many years', 'service-full');
  await sql.batch([
    sql
      .prepare(
        `INSERT INTO official_drafts (year, body, updated_at) VALUES (?1, ?2, ?3)
         ON CONFLICT (year) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at`,
      )
      .bind(year, JSON.stringify(draft), Date.now()),
    ...log(sql, 'draft.save', year),
  ]);
  return everything(sql);
}

/** DELETE /official/:year/draft: drops the draft; what is published stays as it is. */
export async function discardDraft(request: Request, env: Env, year: number): Promise<Response> {
  const sql = await adminWrites(request, env);
  await sql.batch([
    sql.prepare('DELETE FROM official_drafts WHERE year = ?1').bind(year),
    ...log(sql, 'draft.discard', year),
  ]);
  return everything(sql);
}

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/**
 * The stages a draft leaves, given those published. A closed stage stays exactly as it is:
 * its predictions are already shown, and were made on its countries. A draft that would take
 * it away or change its countries is refused, since it was made before the stage closed.
 */
export function publishable(
  draft: OfficialDraft,
  before: readonly StoredStage[],
  now: number,
): StoredStage[] {
  const closed = before.filter((s) => now >= s.lockAt);
  for (const old of closed) {
    const next = draft.stages.find((s) => s.stage === old.stage);
    if (!next || !same(next.countries, old.countries))
      throw new HttpError(409, 'A stage has closed since', 'locked');
  }
  return draft.stages.map(
    (next) => closed.find((s) => s.stage === next.stage) ?? { ...next, result: null },
  );
}

/** POST /official/:year/publish: the draft becomes the year every group plays. */
export async function publish(request: Request, env: Env, year: number): Promise<Response> {
  const sql = await adminWrites(request, env);
  const row = await first(
    sql.prepare('SELECT body FROM official_drafts WHERE year = ?1').bind(year),
  );
  if (!row) throw new HttpError(404, 'No such draft', 'not-found');
  const draft = parseStored(text(row, 'body'), parseDraft);
  if (!draft.stages.length) throw new HttpError(400, 'A year needs a stage', 'bad-request');
  const stages = publishable(draft, (await changeable(sql, year)) ?? [], Date.now());
  const { hostCountry, date, runningOrder, countries } = draft.details;
  await sql.batch([
    sql
      .prepare(
        `INSERT INTO official_years (year, host_country, final_date, running_order, published_at,
           countries)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT (year) DO UPDATE SET
           host_country = excluded.host_country, final_date = excluded.final_date,
           running_order = excluded.running_order, countries = excluded.countries`,
      )
      .bind(
        year,
        hostCountry,
        date,
        JSON.stringify(runningOrder),
        Date.now(),
        JSON.stringify(countries),
      ),
    sql.prepare('DELETE FROM official_stages WHERE year = ?1').bind(year),
    ...stages.map((s) =>
      sql
        .prepare(
          `INSERT INTO official_stages (year, stage, countries, lock_at, result)
           VALUES (?1, ?2, ?3, ?4, ?5)`,
        )
        .bind(
          year,
          s.stage,
          JSON.stringify(s.countries),
          s.lockAt,
          s.result ? JSON.stringify(s.result) : null,
        ),
    ),
    sql.prepare('DELETE FROM official_drafts WHERE year = ?1').bind(year),
    ...log(sql, 'year.publish', year),
  ]);
  return everything(sql);
}

/** DELETE /official/:year: takes a year published by mistake back, while nobody predicted it. */
export async function withdraw(request: Request, env: Env, year: number): Promise<Response> {
  const sql = await adminWrites(request, env);
  await changeable(sql, year);
  const used = await first(
    sql.prepare('SELECT 1 AS used FROM predictions WHERE year = ?1 LIMIT 1').bind(year),
  );
  if (used) throw new HttpError(409, 'The year has predictions', 'in-use');
  await sql.batch([
    sql.prepare('DELETE FROM official_years WHERE year = ?1').bind(year),
    sql.prepare('DELETE FROM official_drafts WHERE year = ?1').bind(year),
    sql.prepare('DELETE FROM group_years WHERE year = ?1').bind(year),
    ...log(sql, 'year.withdraw', year),
  ]);
  return everything(sql);
}

export async function publishedStage(sql: Sql, year: number, stage: Stage): Promise<StoredStage> {
  const found = (await published(sql, year))?.find((s) => s.stage === stage);
  if (!found) throw new HttpError(404, 'No such stage', 'not-found');
  return found;
}

/**
 * POST /official/:year/:stage/close: closes a stage in every group now, by the server's clock,
 * as its results start to be read. A stage already closed stays as it was.
 */
export async function closeStage(
  request: Request,
  env: Env,
  year: number,
  stage: Stage,
): Promise<Response> {
  const sql = await adminWrites(request, env);
  await publishedStage(sql, year, stage);
  await sql.batch([
    sql
      .prepare(
        'UPDATE official_stages SET lock_at = MIN(lock_at, ?1) WHERE year = ?2 AND stage = ?3',
      )
      .bind(Date.now(), year, stage),
    // The songs are over once the final closes.
    ...(stage === 'final' ? [clearState(sql, 'song')] : []),
    ...log(sql, 'stage.close', year, stage),
  ]);
  return everything(sql);
}

/**
 * PUT /official/:year/:stage/result: the result of a stage, in every group at once, once it
 * has closed: before that it would be there for everyone to copy. Sent again, it replaces the
 * last; null takes it back.
 */
export async function setResult(
  request: Request,
  env: Env,
  year: number,
  stage: Stage,
): Promise<Response> {
  const sql = await adminWrites(request, env);
  const { countries, lockAt } = await publishedStage(sql, year, stage);
  if (Date.now() < lockAt) throw new HttpError(409, 'Close the predictions first', 'not-closed');
  const { result } = await body(request, (value) => parseSetResult(stage, value, countries));
  await sql.batch([
    sql
      .prepare('UPDATE official_stages SET result = ?1 WHERE year = ?2 AND stage = ?3')
      .bind(result ? JSON.stringify(result) : null, year, stage),
    ...log(sql, result ? 'result.set' : 'result.clear', year, stage),
  ]);
  return everything(sql);
}
