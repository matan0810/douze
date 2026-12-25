import type { Use } from '../../shared/usage';
import { asksNotToCount, countedToday } from '../domain/counted';
import { keep, loadStored } from '../hooks/storage';
import { apiOrigin } from './api';

const KEY = 'eurorank:counted';

/**
 * Tells the server what this device did today for the first time (`shared/usage.ts`): never
 * who, and with no session. A device that cannot save is left out, since it would count again
 * on every visit. Only the built site: work on it is not use.
 */
export function countUses(uses: readonly Use[]) {
  const origin = apiOrigin();
  if (!origin || !import.meta.env.PROD || !navigator.onLine || asksNotToCount(navigator)) return;
  const counted = loadStored(KEY, countedToday(null, Date.now()), (saved) =>
    countedToday(saved, Date.now()),
  );
  const fresh = uses.filter((use) => !counted.uses.includes(use));
  if (!fresh.length) return;
  try {
    keep(KEY, JSON.stringify({ day: counted.day, uses: [...counted.uses, ...fresh] }));
  } catch {
    return;
  }
  // Best effort: a count that is lost is only a count.
  fetch(`${origin}/uses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uses: fresh }),
    keepalive: true,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  }).catch(() => undefined);
}
