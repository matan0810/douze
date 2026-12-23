import { LIMITS } from '../../shared/config';
import { parseMoved } from '../../shared/groups';
import { newId } from '../../shared/ids';
import { freePiece } from '../../shared/pieces';
import {
  DEFAULT_YEAR_OPTIONS,
  fitEntry,
  isCompleteEntry,
  isYearOver,
  parseEntry,
  parseYearOptions,
  type Stage,
  type StageView,
  type YearInfo,
  type YearOptions,
  type YearView,
} from '../../shared/years';
import { allow, caller, type Caller } from './auth';
import type { Env } from './env';
import { body, log, view, writer } from './groups';
import { HttpError, json, readJson } from './http';
import { detailsOf, parseStored, stageOf, stagesOf, type StoredStage } from './official';
import { all, int, text, textOrNull, type Row, type Sql } from './sql';

/**
 * A group's years (SERVER.md, part 3): the official ones (`official.ts`), the same in every
 * group, with the group's own choices. Every member saves their own prediction until a stage
 * closes. Before that, a member sees only their own prediction and who has finished; after
 * it, everyone's. The clock is the server's.
 */

/**
 * The years a group plays, for a query over `official_years y` with the group as `?1`: those
 * still open when the group was made, which open in it by themselves, and those it has
 * something of. A final that was over before the group existed is not its history.
 */
const PLAYED = `(
  (SELECT MAX(s.lock_at) FROM official_stages s WHERE s.year = y.year) >
    (SELECT g.created_at FROM groups g WHERE g.id = ?1)
  OR EXISTS (SELECT 1 FROM group_years o WHERE o.group_id = ?1 AND o.year = y.year)
  OR EXISTS (SELECT 1 FROM predictions p WHERE p.group_id = ?1 AND p.year = y.year)
)`;

function optionsOf(row: Row | undefined): YearOptions {
  return row
    ? { joker: int(row, 'joker') === 1, season: int(row, 'season') === 1 }
    : { ...DEFAULT_YEAR_OPTIONS };
}

/** A stage as the group plays it: the official one, and the group's choice of jokers. */
type GroupStage = StoredStage & { joker: boolean };

interface GroupYear {
  year: number;
  info: YearInfo;
  stages: GroupStage[];
}

/** The group's years, newest first, or the one asked for: three reads however many there are. */
async function groupYears(sql: Sql, groupId: string, only: number | null): Promise<GroupYear[]> {
  const [years, stages, options] = await Promise.all([
    all(
      sql
        .prepare(
          `SELECT y.year, y.host_country, y.final_date, y.running_order FROM official_years y
           WHERE (?2 IS NULL OR y.year = ?2) AND ${PLAYED} ORDER BY y.year DESC`,
        )
        .bind(groupId, only),
    ),
    all(
      sql
        .prepare(
          `SELECT year, stage, countries, lock_at, result FROM official_stages
           WHERE ?1 IS NULL OR year = ?1`,
        )
        .bind(only),
    ),
    all(
      sql
        .prepare(
          `SELECT year, joker, season FROM group_years
           WHERE group_id = ?1 AND (?2 IS NULL OR year = ?2)`,
        )
        .bind(groupId, only),
    ),
  ]);
  return years.map((row) => {
    const year = int(row, 'year');
    const here = (other: Row) => int(other, 'year') === year;
    const { joker, season } = optionsOf(options.find(here));
    return {
      year,
      info: { ...detailsOf(row), season },
      stages: stagesOf(stages.filter(here)).map((stored) => ({
        ...stored,
        joker: joker && stored.stage === 'final',
      })),
    };
  });
}

/** The group's year, or 404 when it does not play it. */
async function groupYear(sql: Sql, groupId: string, year: number): Promise<GroupYear> {
  const [found] = await groupYears(sql, groupId, year);
  if (!found) throw new HttpError(404, 'No such year', 'not-found');
  return found;
}

/** The group's years as `me` may see them, newest first, or the one asked for. */
async function yearViews(
  sql: Sql,
  groupId: string,
  me: string,
  only: number | null = null,
): Promise<YearView[]> {
  const now = Date.now();
  const [years, entries] = await Promise.all([
    groupYears(sql, groupId, only),
    all(
      sql
        .prepare(
          `SELECT year, stage, member_id, body FROM predictions
           WHERE group_id = ?1 AND (?2 IS NULL OR year = ?2)`,
        )
        .bind(groupId, only),
    ),
  ]);
  return years.map(({ year, info, stages }) => {
    const own = entries.filter((row) => int(row, 'year') === year);
    return { year, now, info, stages: stages.map((stage) => stageView(stage, own, me, now)) };
  });
}

/** A stage as `me` may see it: everyone's predictions once it is locked, else one's own. */
function stageView(
  { stage, countries, lockAt, joker, result }: GroupStage,
  rows: Row[],
  me: string,
  now: number,
): StageView {
  const locked = now >= lockAt;
  const entries = rows
    .filter((row) => stageOf(row) === stage)
    .map((row) => ({
      member: text(row, 'member_id'),
      entry: parseStored(text(row, 'body'), (value) =>
        fitEntry(stage, value, { countries, joker }),
      ),
    }));
  return {
    stage,
    countries,
    lockAt,
    joker,
    locked,
    done: entries.filter((e) => isCompleteEntry(e.entry, countries)).map((e) => e.member),
    entries: entries.filter((e) => locked || e.member === me),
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

export async function listYears(request: Request, env: Env, groupId: string): Promise<Response> {
  const who = await caller(request, env, groupId);
  allow(who, 'group.read');
  const rows = await all(
    env.DB.prepare(`SELECT y.year FROM official_years y WHERE ${PLAYED} ORDER BY y.year DESC`).bind(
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

/**
 * PUT /groups/:id/years/:year: the group's own choices for a year, by a manager. Jokers are
 * settled once the final closes: changing them then would change points already predicted for.
 * Once the year is over nothing changes, or its tables would.
 */
export async function setOptions(
  request: Request,
  env: Env,
  groupId: string,
  year: number,
): Promise<Response> {
  const sql = env.DB;
  const who = await writer(request, env, groupId);
  allow(who, 'settings.write');
  const wanted = await body(request, parseYearOptions);
  const { stages } = await groupYear(sql, groupId, year);
  if (isYearOver(stages)) throw new HttpError(409, 'The year is over', 'year-over');
  const before = optionsOf(
    (
      await all(
        sql
          .prepare('SELECT joker, season FROM group_years WHERE group_id = ?1 AND year = ?2')
          .bind(groupId, year),
      )
    )[0],
  );
  const final = stages.find((s) => s.stage === 'final');
  if (final && Date.now() >= final.lockAt && wanted.joker !== before.joker)
    throw new HttpError(409, 'The final is locked', 'locked');
  await sql.batch([
    sql
      .prepare(
        `INSERT INTO group_years (group_id, year, joker, season) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (group_id, year) DO UPDATE SET
           joker = excluded.joker, season = excluded.season`,
      )
      .bind(groupId, year, wanted.joker ? 1 : 0, wanted.season ? 1 : 0),
    ...log(sql, groupId, who.member.name, 'options.set', String(year)),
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
  const setup = (await groupYear(sql, groupId, year)).stages.find((s) => s.stage === stage);
  if (!setup) throw new HttpError(404, 'No such stage', 'not-found');
  const raw = await readJson(request, LIMITS.bodyBytes);
  if (Date.now() >= setup.lockAt) throw new HttpError(409, 'The stage is locked', 'locked');
  const entry = parseEntry(stage, raw, setup);
  if (!entry) throw new HttpError(400, 'Bad request', 'bad-request');
  await sql
    .prepare(
      `INSERT INTO predictions (group_id, year, stage, member_id, body, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT (group_id, year, stage, member_id) DO UPDATE SET
         body = excluded.body, updated_at = excluded.updated_at`,
    )
    .bind(groupId, year, stage, who.member.id, JSON.stringify(entry), Date.now())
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
  const { stages } = await groupYear(sql, groupId, year);
  const setups = new Map(stages.map((s) => [s.stage, s]));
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
          `INSERT OR IGNORE INTO predictions (group_id, year, stage, member_id, body, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
        )
        .bind(groupId, year, stage, memberId, JSON.stringify(entry), now),
    ),
    ...log(sql, groupId, who.member.name, 'entries.move', moved.name),
  ]);
  return json(await yearView(sql, groupId, year, who.member.id));
}
