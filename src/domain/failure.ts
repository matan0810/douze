import { KINDS, type DeviceError, type Screen } from '../../shared/deviceErrors';
import { parseRoute } from './routes';

/** Where in the site's own published script an error began, as `line:column`. */
function placeOf(stack: string, site: string): string | undefined {
  for (const line of stack.split('\n')) {
    const [, after] = line.split(`${site}assets/`);
    const place = /^[\w.-]+\.js:(\d{1,6}:\d{1,8})\b/.exec(after ?? '');
    if (place) return place[1];
  }
  return undefined;
}

/** The screen an address opens, by its name alone: never whose it is. */
export function screenAt(hash: string): Screen {
  const route = parseRoute(hash);
  return route.name === 'final' ? route.view : route.name;
}

/**
 * What the server is told of an error (`shared/deviceErrors.ts`), or undefined for one that is
 * not the site's own: a browser's extension, say. The error's words are left out: they may hold
 * something a person wrote.
 */
export function describeFailure(
  error: unknown,
  { hash, site, version }: { hash: string; site: string; version: string },
): DeviceError | undefined {
  if (!(error instanceof Error)) return undefined;
  const place = placeOf(error.stack ?? '', site);
  if (!place) return undefined;
  const kind = KINDS.find((known) => known === error.name) ?? 'Error';
  return { version, screen: screenAt(hash), kind, place };
}
