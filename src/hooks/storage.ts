/**
 * Reads a value saved in `localStorage`. Anything stored there may have been written by an
 * older release, edited by hand or by another page on the same origin (every project of
 * this GitHub account shares matan0810.github.io), so it is parsed and checked, never cast.
 */
export function readStored<T>(
  raw: string | null,
  fallback: T,
  parse: (value: unknown) => T | undefined,
): T {
  if (raw === null) return fallback;
  try {
    return parse(JSON.parse(raw)) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Keys of a rehearsal: what is under them lives in memory, and never reaches the device. */
export const MEMORY = 'memory:';
const memory = new Map<string, string>();

export function forgetMemory() {
  memory.clear();
}

function read(key: string): string | null {
  return key.startsWith(MEMORY) ? (memory.get(key) ?? null) : localStorage.getItem(key);
}

/** Keeps a value under a key; may throw, as `localStorage` does (private mode, quota). */
export function keep(key: string, value: string) {
  if (key.startsWith(MEMORY)) memory.set(key, value);
  else localStorage.setItem(key, value);
}

/** What this device keeps under a key, checked by `parse`; the fallback when storage fails. */
export function loadStored<T>(
  key: string,
  fallback: T,
  parse: (value: unknown) => T | undefined,
): T {
  try {
    return readStored(read(key), fallback, parse);
  } catch {
    return fallback;
  }
}
