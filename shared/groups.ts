import { isRole, type Role } from './capabilities';
import { LIMITS } from './config';
import { isId, isSecret } from './ids';
import { record } from './json';
import { cleanName } from './names';
import { isPiece, type Piece } from './pieces';
import {
  isStage,
  MAX_YEARS,
  parseEntry,
  parseYears,
  parseYearView,
  STAGES,
  type Entry,
  type Stage,
  type StageSetup,
  type YearView,
} from './years';

/**
 * What the site and the Worker say to each other about groups: one parser per message,
 * used on both ends. Anything that does not fit is refused (undefined), never cast; an
 * unknown field is refused too (OWASP: mass assignment).
 */

/** A name as a person typed it: cleaned, then within the project's limits. */
export function parseName(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > LIMITS.nameMax * 4) return undefined;
  const name = cleanName(value, LIMITS.nameMax);
  return name.length >= LIMITS.nameMin ? name : undefined;
}

export interface CreateGroup {
  group: string;
  me: string;
}

export function parseCreateGroup(value: unknown): CreateGroup | undefined {
  const json = record(value, ['group', 'me']);
  const group = parseName(json?.group);
  const me = parseName(json?.me);
  return group && me ? { group, me } : undefined;
}

export interface RenameGroup {
  name: string;
}

export function parseRenameGroup(value: unknown): RenameGroup | undefined {
  const name = parseName(record(value, ['name'])?.name);
  return name ? { name } : undefined;
}

export interface Join {
  name: string;
  /** The joiner says this name, already in the group and held by nobody, is theirs. */
  claim: boolean;
}

export function parseJoin(value: unknown): Join | undefined {
  const json = record(value, ['name', 'claim']);
  const name = parseName(json?.name);
  const claim = json?.claim === undefined ? false : json.claim;
  return name && typeof claim === 'boolean' ? { name, claim } : undefined;
}

export interface SetRole {
  role: 'admin' | 'member';
}

export function parseSetRole(value: unknown): SetRole | undefined {
  const role = record(value, ['role'])?.role;
  return role === 'admin' || role === 'member' ? { role } : undefined;
}

/** A person added before they sign in: a nickname and nothing else. */
export interface AddMember {
  name: string;
}

export function parseAddMember(value: unknown): AddMember | undefined {
  const name = parseName(record(value, ['name'])?.name);
  return name ? { name } : undefined;
}

export interface DeleteGroup {
  /** The group's name, typed again: a deletion is never one tap. */
  confirm: string;
}

export function parseDeleteGroup(value: unknown): DeleteGroup | undefined {
  const confirm = parseName(record(value, ['confirm'])?.confirm);
  return confirm ? { confirm } : undefined;
}

export interface Member {
  id: string;
  name: string;
  role: Role;
  /** The name for the English pages, when the group has one. */
  nameEn?: string;
  /** Their colour; absent for members from before the server kept them. */
  piece?: Piece;
  /** Nobody holds the name yet: its person has still to join. */
  waiting?: true;
  /** Waiting, and with no prediction to keep: a manager can take it off the list. */
  unused?: true;
}

export interface GroupView {
  id: string;
  name: string;
  me: Member;
  members: Member[];
}

function parseMember(value: unknown): Member | undefined {
  const json = record(value, ['id', 'name', 'role', 'nameEn', 'piece', 'waiting', 'unused']);
  const name = parseName(json?.name);
  if (!json || !isId(json.id) || !name || !isRole(json.role)) return undefined;
  const nameEn = json.nameEn === undefined ? undefined : parseName(json.nameEn);
  if (json.nameEn !== undefined && !nameEn) return undefined;
  if (json.piece !== undefined && !isPiece(json.piece)) return undefined;
  if (json.waiting !== undefined && json.waiting !== true) return undefined;
  if (json.unused !== undefined && json.unused !== true) return undefined;
  return {
    id: json.id,
    name,
    role: json.role,
    ...(nameEn ? { nameEn } : {}),
    ...(json.piece ? { piece: json.piece } : {}),
    ...(json.waiting ? { waiting: true } : {}),
    ...(json.unused ? { unused: true } : {}),
  };
}

export function parseGroupView(value: unknown): GroupView | undefined {
  const json = record(value, ['id', 'name', 'me', 'members']);
  const name = parseName(json?.name);
  const me = parseMember(json?.me);
  if (!json || !isId(json.id) || !name || !me || !Array.isArray(json.members)) return undefined;
  if (json.members.length > LIMITS.membersPerGroup) return undefined;
  const members = json.members.map(parseMember);
  return members.every((m): m is Member => !!m) ? { id: json.id, name, me, members } : undefined;
}

/** Everything a member may see of a group at once: who is in it, and every year it plays. */
export interface GroupGames {
  group: GroupView;
  years: YearView[];
}

export function parseGroupGames(value: unknown): GroupGames | undefined {
  const json = record(value, ['group', 'years']);
  const group = parseGroupView(json?.group);
  if (!json || !group || !Array.isArray(json.years) || json.years.length > MAX_YEARS)
    return undefined;
  const years = json.years.map(parseYearView);
  return years.every((y): y is YearView => !!y) ? { group, years } : undefined;
}

export interface Joined {
  group: GroupView;
  /** The invite secret: returned when a group is made. */
  invite?: string;
}

export function parseJoined(value: unknown): Joined | undefined {
  const json = record(value, ['group', 'invite']);
  const group = parseGroupView(json?.group);
  if (!json || !group) return undefined;
  if (json.invite !== undefined && !isSecret(json.invite)) return undefined;
  return { group, ...(isSecret(json.invite) ? { invite: json.invite } : {}) };
}

export interface Preview {
  name: string;
  /**
   * `held`: a person has the name already; one nobody holds is for its person to claim.
   * `years`: the years the name has predictions in, so its person knows it is theirs.
   */
  members: { name: string; role: Role; held: boolean; years: number[] }[];
}

export function parsePreview(value: unknown): Preview | undefined {
  const json = record(value, ['name', 'members']);
  const name = parseName(json?.name);
  if (!json || !name || !Array.isArray(json.members)) return undefined;
  const members = json.members.flatMap((raw): Preview['members'] => {
    const m = record(raw, ['name', 'role', 'held', 'years']);
    const memberName = parseName(m?.name);
    // A server from before the years were sent says nothing of them: none to show.
    const years = m?.years === undefined ? [] : parseYears({ years: m.years });
    return memberName && isRole(m?.role) && typeof m.held === 'boolean' && years
      ? [{ name: memberName, role: m.role, held: m.held, years }]
      : [];
  });
  return members.length === json.members.length ? { name, members } : undefined;
}

/** One person's predictions of a year, moved into the group from a manager's device. */
export interface Moved {
  name: string;
  entries: { stage: Stage; entry: Entry }[];
}

/** Each prediction is checked against its stage by the server, which alone knows the setup. */
export function parseMoved(
  value: unknown,
  setups: ReadonlyMap<Stage, Pick<StageSetup, 'countries' | 'joker'>>,
): Moved | undefined {
  const json = record(value, ['name', 'entries']);
  const name = parseName(json?.name);
  if (!json || !name || !Array.isArray(json.entries)) return undefined;
  if (!json.entries.length || json.entries.length > STAGES.length) return undefined;
  const entries = json.entries.flatMap((raw): Moved['entries'] => {
    const item = record(raw, ['stage', 'entry']);
    if (!item || !isStage(item.stage)) return [];
    const setup = setups.get(item.stage);
    const entry = setup && parseEntry(item.stage, item.entry, setup);
    return entry ? [{ stage: item.stage, entry }] : [];
  });
  const stages = new Set(entries.map((e) => e.stage));
  return stages.size === json.entries.length ? { name, entries } : undefined;
}

export interface AuditEntry {
  at: number;
  actor: string | null;
  action: AuditAction;
  subject: string | null;
}

export const AUDIT_ACTIONS = [
  'group.create',
  'group.rename',
  'member.join',
  'member.claim',
  'member.leave',
  'member.release',
  'member.remove',
  'member.add',
  'role.change',
  'owner.change',
  'invite.rotate',
  'stage.set',
  'stage.remove',
  'stage.close',
  'result.set',
  'year.set',
  'entries.move',
  'options.set',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export function isAuditAction(value: unknown): value is AuditAction {
  return AUDIT_ACTIONS.some((action) => action === value);
}

/** Why a request was refused, as a closed list the site turns into words. */
export const ERROR_CODES = [
  'bad-request',
  'not-found',
  'unauthorized',
  'forbidden',
  'invite-wrong',
  'name-taken',
  'group-full',
  'service-full',
  'rate-limited',
  'confirm-wrong',
  'owner-stays',
  'locked',
  'not-closed',
  'year-over',
  'in-use',
  'paused',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export function isErrorCode(value: unknown): value is ErrorCode {
  return ERROR_CODES.some((code) => code === value);
}

export function parseAudit(value: unknown): AuditEntry[] | undefined {
  if (!Array.isArray(value) || value.length > 100) return undefined;
  const entries = value.map((raw): AuditEntry | undefined => {
    const json = record(raw, ['at', 'actor', 'action', 'subject']);
    if (!json || typeof json.at !== 'number' || !isAuditAction(json.action)) return undefined;
    const name = (v: unknown) => (v === null ? null : (parseName(v) ?? undefined));
    const actor = name(json.actor);
    const subject = typeof json.subject === 'string' ? json.subject.slice(0, 100) : null;
    return actor === undefined ? undefined : { at: json.at, actor, action: json.action, subject };
  });
  return entries.every((e): e is AuditEntry => !!e) ? entries : undefined;
}
