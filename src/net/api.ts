import {
  isErrorCode,
  parseAudit,
  parseGroupGames,
  parseGroupView,
  parseJoined,
  parsePreview,
  type AuditEntry,
  type ErrorCode,
  type GroupGames,
  type GroupView,
  type Moved,
  type Joined,
  type Preview,
} from '../../shared/groups';
import { isJson } from '../../shared/json';
import { parseReports, type KeptReport, type Report } from '../../shared/reports';
import { isSecret } from '../../shared/ids';
import { parseMe, parseSession, type Me, type Session } from '../../shared/accounts';
import { serverOrigin } from '../../shared/origin';
import { loadSession } from '../state/session';
import {
  parseYears,
  parseYearView,
  type Entry,
  type Stage,
  type YearOptions,
  type YearView,
} from '../../shared/years';
import {
  parseOfficial,
  parseOfficialLog,
  type Official,
  type OfficialDraft,
  type OfficialLogEntry,
} from '../../shared/official';

import {
  parseNews,
  parseOverview,
  type Brake,
  type Overview,
  type SiteMessage,
  type SiteNews,
} from '../../shared/site';

/**
 * The server, as the site sees it (SERVER.md; the Worker in `worker/`). Its address comes from
 * the build (`VITE_API_URL`); without one, there are no groups on this build. Every answer
 * is parsed by the same code the server uses (`shared/groups.ts`), never cast.
 */
export type Failure = ErrorCode | 'network' | 'unknown';
export type Result<T> = { ok: true; value: T } | { ok: false; error: Failure };

/** The API's origin, if this build has one (`shared/origin.ts`). */
export function apiOrigin(): string | undefined {
  return serverOrigin(import.meta.env.VITE_API_URL);
}

/**
 * Announced after anything in a group was changed from here, or an official year, which is in
 * every group: what is on show is read again.
 */
export const GROUP_CHANGED = 'eurorank:group-changed';

const CHANGES = /^\/(groups|official)\/|^\/admin\/owner$/;
/** Deleting or leaving a group: there is nothing of it to read again, and asking is refused. */
const GONE = /^\/groups\/[^/]+(\/members\/me)?$/;

const TIMEOUT = 10_000;

interface Call {
  method: string;
  path: string;
  invite?: string;
  body?: unknown;
}

async function call<T>(
  { method, path, invite, body }: Call,
  parse: (value: unknown) => T | undefined,
): Promise<Result<T>> {
  const origin = apiOrigin();
  if (!origin) return { ok: false, error: 'network' };
  const headers: Record<string, string> = {};
  // Whoever is signed in on this device speaks for themselves: no screen passes a token.
  const token = loadSession()?.token;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (invite) headers['X-Invite'] = invite;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response: Response;
  try {
    response = await fetch(`${origin}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  } catch {
    return { ok: false, error: 'network' };
  }
  const data: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const code =
      typeof data === 'object' && data !== null && 'code' in data ? data.code : undefined;
    return { ok: false, error: isErrorCode(code) ? code : 'unknown' };
  }
  const gone = method === 'DELETE' && GONE.test(path);
  if (method !== 'GET' && CHANGES.test(path) && !gone)
    window.dispatchEvent(new Event(GROUP_CHANGED));
  const value = parse(data);
  return value === undefined ? { ok: false, error: 'unknown' } : { ok: true, value };
}

const nothing = (): null => null;
const inviteOf = (value: unknown) =>
  typeof value === 'object' && value !== null && 'invite' in value && isSecret(value.invite)
    ? value.invite
    : undefined;

export const api = {
  collectSession: (code: string): Promise<Result<Session>> =>
    call({ method: 'POST', path: '/auth/session', body: { code } }, parseSession),
  signOut: (): Promise<Result<null>> => call({ method: 'DELETE', path: '/auth/session' }, nothing),
  deleteMe: (): Promise<Result<null>> => call({ method: 'DELETE', path: '/me' }, nothing),
  me: (): Promise<Result<Me>> => call({ method: 'GET', path: '/me' }, parseMe),
  createGroup: (group: string, me: string): Promise<Result<Joined>> =>
    call({ method: 'POST', path: '/groups', body: { group, me } }, parseJoined),
  readGroup: (id: string): Promise<Result<GroupView>> =>
    call({ method: 'GET', path: `/groups/${id}` }, parseGroupView),
  /** The group with every year it plays, in one answer. */
  readGames: (id: string): Promise<Result<GroupGames>> =>
    call({ method: 'GET', path: `/groups/${id}/games` }, parseGroupGames),
  preview: (id: string, invite: string): Promise<Result<Preview>> =>
    call({ method: 'GET', path: `/groups/${id}/preview`, invite }, parsePreview),
  join: (id: string, invite: string, name: string, claim: boolean): Promise<Result<Joined>> =>
    call(
      { method: 'POST', path: `/groups/${id}/join`, invite, body: { name, claim } },
      parseJoined,
    ),
  /** The invitation's secret, for a manager; null for a link from before the server kept it. */
  readInvite: (id: string): Promise<Result<string | null>> =>
    call({ method: 'GET', path: `/groups/${id}/invite` }, (value) =>
      isJson(value) && value.invite === null ? null : inviteOf(value),
    ),
  keepInvite: (id: string, invite: string): Promise<Result<string>> =>
    call({ method: 'PUT', path: `/groups/${id}/invite`, invite }, inviteOf),
  report: (report: Report): Promise<Result<null>> =>
    call({ method: 'POST', path: '/reports', body: report }, nothing),
  renewInvite: (id: string): Promise<Result<string>> =>
    call({ method: 'POST', path: `/groups/${id}/invite` }, inviteOf),
  setRole: (id: string, member: string, role: 'admin' | 'member') =>
    call(
      { method: 'PUT', path: `/groups/${id}/members/${member}/role`, body: { role } },
      parseGroupView,
    ),
  release: (id: string, member: string) =>
    call({ method: 'DELETE', path: `/groups/${id}/members/${member}/claim` }, parseGroupView),
  removeMember: (id: string, member: string) =>
    call({ method: 'DELETE', path: `/groups/${id}/members/${member}` }, parseGroupView),
  offerGroup: (id: string, to: string) =>
    call({ method: 'PUT', path: `/groups/${id}/offer`, body: { to } }, parseGroupView),
  dropOffer: (id: string) =>
    call({ method: 'DELETE', path: `/groups/${id}/offer` }, parseGroupView),
  acceptGroup: (id: string) =>
    call({ method: 'POST', path: `/groups/${id}/owner` }, parseGroupView),
  leave: (id: string): Promise<Result<null>> =>
    call({ method: 'DELETE', path: `/groups/${id}/members/me` }, nothing),
  renameGroup: (id: string, name: string): Promise<Result<GroupView>> =>
    call({ method: 'PUT', path: `/groups/${id}/name`, body: { name } }, parseGroupView),
  deleteGroup: (id: string, confirm: string): Promise<Result<null>> =>
    call({ method: 'DELETE', path: `/groups/${id}`, body: { confirm } }, nothing),
  audit: (id: string): Promise<Result<AuditEntry[]>> =>
    call({ method: 'GET', path: `/groups/${id}/audit` }, parseAudit),
  years: (id: string): Promise<Result<number[]>> =>
    call({ method: 'GET', path: `/groups/${id}/years` }, parseYears),
  readYear: (id: string, year: number): Promise<Result<YearView>> =>
    call({ method: 'GET', path: `/groups/${id}/years/${year}` }, parseYearView),
  setOptions: (id: string, year: number, options: YearOptions) =>
    call({ method: 'PUT', path: `/groups/${id}/years/${year}`, body: options }, parseYearView),
  moveIn: (id: string, year: number, moved: Moved) =>
    call(
      { method: 'POST', path: `/groups/${id}/years/${year}/entries`, body: moved },
      parseYearView,
    ),
  saveEntry: (id: string, year: number, stage: Stage, entry: Entry) =>
    call(
      { method: 'PUT', path: `/groups/${id}/years/${year}/${stage}/entry`, body: entry },
      parseYearView,
    ),
};

/** The official years, for the site's admin alone. Every change answers with all of them. */
export const officialApi = {
  read: (): Promise<Result<Official>> => call({ method: 'GET', path: '/official' }, parseOfficial),
  log: (): Promise<Result<OfficialLogEntry[]>> =>
    call({ method: 'GET', path: '/official/log' }, parseOfficialLog),
  saveDraft: (year: number, draft: OfficialDraft) =>
    call({ method: 'PUT', path: `/official/${year}`, body: draft }, parseOfficial),
  discardDraft: (year: number) =>
    call({ method: 'DELETE', path: `/official/${year}/draft` }, parseOfficial),
  publish: (year: number) =>
    call({ method: 'POST', path: `/official/${year}/publish` }, parseOfficial),
  withdraw: (year: number) => call({ method: 'DELETE', path: `/official/${year}` }, parseOfficial),
  close: (year: number, stage: Stage) =>
    call({ method: 'POST', path: `/official/${year}/${stage}/close` }, parseOfficial),
  setResult: (year: number, stage: Stage, result: string[] | null) =>
    call(
      { method: 'PUT', path: `/official/${year}/${stage}/result`, body: { result } },
      parseOfficial,
    ),
};

/** What the site's admin tells everyone; anyone may ask, signed in or not. */
export const siteNews = (): Promise<Result<SiteNews>> =>
  call({ method: 'GET', path: '/site' }, parseNews);

/** The site as a whole, for its admin alone. Every change answers with all of it. */
export const adminApi = {
  read: (): Promise<Result<Overview>> => call({ method: 'GET', path: '/admin' }, parseOverview),
  reports: (): Promise<Result<KeptReport[]>> =>
    call({ method: 'GET', path: '/admin/reports' }, parseReports),
  deleteReport: (id: string): Promise<Result<KeptReport[]>> =>
    call({ method: 'DELETE', path: `/admin/reports/${id}` }, parseReports),
  setMessage: (message: SiteMessage) =>
    call({ method: 'PUT', path: '/admin/message', body: message }, parseOverview),
  clearMessage: () => call({ method: 'DELETE', path: '/admin/message' }, parseOverview),
  setSong: (year: number, country: string | null) =>
    call({ method: 'PUT', path: '/admin/song', body: { year, country } }, parseOverview),
  setPause: (what: Brake, paused: boolean) =>
    call({ method: 'PUT', path: '/admin/pause', body: { what, paused } }, parseOverview),
  handOver: (group: string, code: string) =>
    call({ method: 'POST', path: '/admin/owner', body: { group, code } }, parseOverview),
};

/** Where to send a person to sign in with Google: the Worker, which sends them on and back. */
export function signInUrl(back: string): string | undefined {
  const origin = apiOrigin();
  return origin ? `${origin}/auth/google?back=${encodeURIComponent(back)}` : undefined;
}
