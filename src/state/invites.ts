import { isId, isSecret } from '../../shared/ids';
import { isRecord } from '../domain/parse';

/**
 * Invitation links this device kept from when the server did not (SECURITY.md): by group, the
 * link's secret. Nothing is added any more; each is handed to the server and forgotten when
 * a manager opens the group's page (`screens/groups/useInvite.ts`).
 */
export const INVITES_KEY = 'eurorank:invites';
const MAX = 50;

export function parseInvites(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter((entry): entry is [string, string] => isId(entry[0]) && isSecret(entry[1]))
      .slice(0, MAX),
  );
}

function load(): Record<string, string> {
  try {
    return parseInvites(JSON.parse(localStorage.getItem(INVITES_KEY) ?? '{}'));
  } catch {
    return {};
  }
}

export function inviteOf(group: string): string | undefined {
  return load()[group];
}

export function forgetInvite(group: string) {
  const rest = Object.fromEntries(Object.entries(load()).filter(([id]) => id !== group));
  try {
    if (Object.keys(rest).length) localStorage.setItem(INVITES_KEY, JSON.stringify(rest));
    else localStorage.removeItem(INVITES_KEY);
  } catch {
    // Nothing to forget if storage is unavailable.
  }
}
