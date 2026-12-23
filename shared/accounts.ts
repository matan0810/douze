import { isRole, type Role } from './capabilities';
import { isId, isSecret } from './ids';
import { record } from './json';
import { parseName } from './groups';

/**
 * What the site and the Worker say about who someone is (SERVER.md, "Identity"): a Google
 * account signs in, the site collects a session, and asks which groups the account is in.
 */

/** The code a finished sign-in leaves in the address, to be exchanged once for a session. */
export function parseCodeBody(value: unknown): { code: string } | undefined {
  const code = record(value, ['code'])?.code;
  return isSecret(code) ? { code } : undefined;
}

/**
 * Where sign-in brings the person back to: a path of the site's own hash addresses, never a
 * host and never `//`, checked wherever it is received and again when it is used.
 */
export function isBack(value: unknown): value is string {
  return typeof value === 'string' && /^\/[\w/-]{0,200}$/.test(value) && !value.includes('//');
}

export interface Session {
  /** The session token: kept on this device, sent as `Authorization: Bearer`. */
  token: string;
  /** The first name Google gives, for this device's greeting only: the server keeps none. */
  name: string;
  /** The address to go on to. */
  back?: string;
}

export function parseSession(value: unknown): Session | undefined {
  const json = record(value, ['token', 'name', 'back']);
  const name = parseName(json?.name);
  if (!json || !isSecret(json.token) || !name) return undefined;
  if (json.back !== undefined && !isBack(json.back)) return undefined;
  return { token: json.token, name, ...(isBack(json.back) ? { back: json.back } : {}) };
}

export interface MyGroup {
  id: string;
  name: string;
  /** Who the account is in that group, and as what. */
  me: { id: string; name: string; role: Role };
}

export interface Me {
  /** The code to tell the owner who this account is (12 characters in three groups). */
  code: string;
  groups: MyGroup[];
  /** The site's admin, who enters the official years (`official.ts`). */
  admin?: true;
}

/** As many groups as one account may belong to. */
const MAX_GROUPS = 50;

export function parseMe(value: unknown): Me | undefined {
  const json = record(value, ['code', 'groups', 'admin']);
  if (
    !json ||
    typeof json.code !== 'string' ||
    !/^[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}$/.test(json.code)
  )
    return undefined;
  if (json.admin !== undefined && json.admin !== true) return undefined;
  if (!Array.isArray(json.groups) || json.groups.length > MAX_GROUPS) return undefined;
  const groups = json.groups.map((raw): MyGroup | undefined => {
    const g = record(raw, ['id', 'name', 'me']);
    const groupName = parseName(g?.name);
    const me = record(g?.me, ['id', 'name', 'role']);
    const myName = parseName(me?.name);
    return g && isId(g.id) && groupName && me && isId(me.id) && myName && isRole(me.role)
      ? { id: g.id, name: groupName, me: { id: me.id, name: myName, role: me.role } }
      : undefined;
  });
  return groups.every((g): g is MyGroup => !!g)
    ? { code: json.code, groups, ...(json.admin ? { admin: true } : {}) }
    : undefined;
}
