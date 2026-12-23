import { browserStore, type Store } from './games';

/** Years whose predictions the person chose to leave on this device, per group. */
export const KEPT_KEY = 'eurorank:kept';
const MAX_KEPT = 200;

export function parseKept(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(value)
      ? value.filter((v): v is string => typeof v === 'string' && v.length < 40).slice(-MAX_KEPT)
      : [];
  } catch {
    return [];
  }
}

const entry = (group: string, year: number) => `${group}:${year}`;

export function isKept(group: string, year: number, store: Store = browserStore): boolean {
  return parseKept(store.get(KEPT_KEY)).includes(entry(group, year));
}

export function keep(group: string, year: number, store: Store = browserStore): void {
  const all = parseKept(store.get(KEPT_KEY)).filter((e) => e !== entry(group, year));
  store.set(KEPT_KEY, JSON.stringify([...all, entry(group, year)].slice(-MAX_KEPT)));
}
