import { isId } from '../../shared/ids';
import { isStage, isYear, type Stage } from '../../shared/years';
import type { Env } from './env';
import { deleteMe } from './account';
import { collectSession, finishSignIn, signOut, startSignIn } from './google';
import {
  auditLog,
  createGroup,
  myGroups,
  deleteGroup,
  renameGroup,
  join,
  leave,
  preview,
  readGroup,
  release,
  removeMember,
  setRole,
} from './groups';
import { acceptGroup, dropOffer, offerGroup } from './handover';
import { clearMessage, handOver, readOverview, setMessage, setPause, setSong } from './admin';
import { reportDeviceError } from './deviceErrors';
import { recordError } from './errors';
import { keepInvite, readInvite, rotateInvite } from './invites';
import { deleteReport, readReports, sendReport } from './reports';
import { corsHeaders, guard, HttpError, json } from './http';
import {
  closeStage,
  discardDraft,
  publish,
  readOfficial,
  readOfficialLog,
  saveDraft,
  setResult,
  withdraw,
} from './official';
import { readSite } from './site';
import { first } from './sql';
import { countUses } from './uses';
import { listYears, moveEntries, readGames, readYear, saveEntry, setOptions } from './years';

/** The service's name, as the health address reports it. */
export const SERVICE = 'douze-api';

/** The Worker answers, and so does its database, with its tables in place. */
async function health(env: Env): Promise<Response> {
  await first(env.DB.prepare('SELECT COUNT(*) AS n FROM sign_ins'));
  return json({ ok: true, service: SERVICE, version: env.VERSION });
}

type Handler = (request: Request, env: Env, ids: string[]) => Promise<Response>;

/** A year and a stage from a path already checked by `match`. */
function yearStage(year = '', stage = ''): [number, Stage] {
  const y = Number(year);
  if (!isYear(y) || !isStage(stage)) throw new HttpError(404, 'Not found', 'not-found');
  return [y, stage];
}

/**
 * Every address the API answers, by method and path; `:id` is a group's or member's id,
 * checked before any handler runs. Anything else is a 404: deny by default.
 */
const ROUTES: [method: string, path: string, run: Handler][] = [
  ['GET', '/health', (_, e) => health(e)],
  // What the admin tells everyone: the message, and the song on stage.
  ['GET', '/site', (_, e) => readSite(e)],
  // The site failed on someone's device: a count for the admin, open to anyone.
  ['POST', '/errors', (r, e) => reportDeviceError(r, e)],
  // Devices that opened the site today: a sum for the admin, open to anyone.
  ['POST', '/uses', (r, e) => countUses(r, e)],
  // What a signed-in person wrote of something that went wrong, for the admin to read.
  ['POST', '/reports', (r, e) => sendReport(r, e)],
  ['GET', '/auth/google', (r, e) => startSignIn(r, e)],
  ['GET', '/auth/google/callback', (r, e) => finishSignIn(r, e)],
  ['POST', '/auth/session', (r, e) => collectSession(r, e)],
  ['DELETE', '/auth/session', (r, e) => signOut(r, e)],
  ['GET', '/me', (r, e) => myGroups(r, e)],
  ['DELETE', '/me', (r, e) => deleteMe(r, e)],
  ['POST', '/groups', (r, e) => createGroup(r, e)],
  ['GET', '/groups/:id', (r, e, [g = '']) => readGroup(r, e, g)],
  ['DELETE', '/groups/:id', (r, e, [g = '']) => deleteGroup(r, e, g)],
  ['PUT', '/groups/:id/name', (r, e, [g = '']) => renameGroup(r, e, g)],
  ['GET', '/groups/:id/preview', (r, e, [g = '']) => preview(r, e, g)],
  ['POST', '/groups/:id/join', (r, e, [g = '']) => join(r, e, g)],
  ['GET', '/groups/:id/invite', (r, e, [g = '']) => readInvite(r, e, g)],
  ['PUT', '/groups/:id/invite', (r, e, [g = '']) => keepInvite(r, e, g)],
  ['POST', '/groups/:id/invite', (r, e, [g = '']) => rotateInvite(r, e, g)],
  ['GET', '/groups/:id/audit', (r, e, [g = '']) => auditLog(r, e, g)],
  ['DELETE', '/groups/:id/members/me', (r, e, [g = '']) => leave(r, e, g)],
  ['PUT', '/groups/:id/offer', (r, e, [g = '']) => offerGroup(r, e, g)],
  ['DELETE', '/groups/:id/offer', (r, e, [g = '']) => dropOffer(r, e, g)],
  ['POST', '/groups/:id/owner', (r, e, [g = '']) => acceptGroup(r, e, g)],
  ['DELETE', '/groups/:id/members/:id', (r, e, [g = '', m = '']) => removeMember(r, e, g, m)],
  ['PUT', '/groups/:id/members/:id/role', (r, e, [g = '', m = '']) => setRole(r, e, g, m)],
  ['DELETE', '/groups/:id/members/:id/claim', (r, e, [g = '', m = '']) => release(r, e, g, m)],
  ['GET', '/groups/:id/games', (r, e, [g = '']) => readGames(r, e, g)],
  ['GET', '/groups/:id/years', (r, e, [g = '']) => listYears(r, e, g)],
  [
    'GET',
    '/groups/:id/years/:year',
    (r, e, [g = '', y]) => readYear(r, e, g, yearStage(y, 'final')[0]),
  ],
  [
    'PUT',
    '/groups/:id/years/:year',
    (r, e, [g = '', y]) => setOptions(r, e, g, yearStage(y, 'final')[0]),
  ],
  [
    'POST',
    '/groups/:id/years/:year/entries',
    (r, e, [g = '', y]) => moveEntries(r, e, g, yearStage(y, 'final')[0]),
  ],
  [
    'PUT',
    '/groups/:id/years/:year/:stage/entry',
    (r, e, [g = '', y, s]) => saveEntry(r, e, g, ...yearStage(y, s)),
  ],
  // The site's admin only: every one of these asks `official.ts` who is calling, first.
  ['GET', '/admin', (r, e) => readOverview(r, e)],
  ['PUT', '/admin/message', (r, e) => setMessage(r, e)],
  ['DELETE', '/admin/message', (r, e) => clearMessage(r, e)],
  ['PUT', '/admin/song', (r, e) => setSong(r, e)],
  ['PUT', '/admin/pause', (r, e) => setPause(r, e)],
  ['POST', '/admin/owner', (r, e) => handOver(r, e)],
  ['GET', '/admin/reports', (r, e) => readReports(r, e)],
  ['DELETE', '/admin/reports/:id', (r, e, [id = '']) => deleteReport(r, e, id)],
  ['GET', '/official', (r, e) => readOfficial(r, e)],
  ['GET', '/official/log', (r, e) => readOfficialLog(r, e)],
  ['PUT', '/official/:year', (r, e, [y]) => saveDraft(r, e, Number(y))],
  ['DELETE', '/official/:year', (r, e, [y]) => withdraw(r, e, Number(y))],
  ['DELETE', '/official/:year/draft', (r, e, [y]) => discardDraft(r, e, Number(y))],
  ['POST', '/official/:year/publish', (r, e, [y]) => publish(r, e, Number(y))],
  ['POST', '/official/:year/:stage/close', (r, e, [y, s]) => closeStage(r, e, ...yearStage(y, s))],
  ['PUT', '/official/:year/:stage/result', (r, e, [y, s]) => setResult(r, e, ...yearStage(y, s))],
];

/** The ids in `path` if it fits `pattern`, or undefined. */
function match(pattern: string, path: string): string[] | undefined {
  const want = pattern.split('/');
  const have = path.split('/');
  if (want.length !== have.length) return undefined;
  const ids: string[] = [];
  for (const [i, part] of want.entries()) {
    const value = have[i] ?? '';
    if (part === ':id') {
      if (!isId(value)) return undefined;
      ids.push(value);
    } else if (part === ':year') {
      if (!/^\d{4}$/.test(value) || !isYear(Number(value))) return undefined;
      ids.push(value);
    } else if (part === ':stage') {
      if (!isStage(value)) return undefined;
      ids.push(value);
    } else if (part !== value) return undefined;
  }
  return ids;
}

async function route(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  let known = false;
  for (const [method, pattern, run] of ROUTES) {
    const ids = match(pattern, pathname);
    if (!ids) continue;
    known = true;
    if (method === request.method) return run(request, env, ids);
  }
  if (known) throw new HttpError(405, 'Method not allowed', 'bad-request');
  throw new HttpError(404, 'Not found', 'not-found');
}

/**
 * The address as the log and the admin's list of failures have it: its own line of `ROUTES`, so
 * that no id, name or secret someone put in an address is ever written down.
 */
function shapeOf(path: string): string {
  return ROUTES.find(([, pattern]) => match(pattern, path))?.[1] ?? '(unknown)';
}

/**
 * Every request: preflight, the router inside `guard`, CORS for the site's own origin, and
 * one log line (method, the path's shape and status: no address, no id, no header, no body).
 */
export async function handle(request: Request, env: Env): Promise<Response> {
  const cors = corsHeaders(request, env);
  const shape = shapeOf(new URL(request.url).pathname);
  const answer =
    request.method === 'OPTIONS'
      ? new Response(null, { status: 204, headers: cors })
      : await guard(
          () => route(request, env),
          (kind) => recordError(env.DB, `${request.method} ${shape}`, kind),
        );
  for (const [name, value] of Object.entries(cors)) answer.headers.set(name, value);
  console.log(request.method, shape, answer.status);
  return answer;
}
