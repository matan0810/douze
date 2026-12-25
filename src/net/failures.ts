import { describeFailure } from '../domain/failure';
import { apiOrigin } from './api';

/** A page that fails again and again is told of a few times, not forever. */
const PER_VISIT = 5;

/**
 * Tells the server when the site fails on this device, so that the admin hears of it
 * (`shared/deviceErrors.ts`). Sent with no session, so nothing says whose device it was.
 */
export function watchFailures() {
  const origin = apiOrigin();
  if (!origin) return;
  const told = new Set<string>();
  const tell = (error: unknown) => {
    const failure = describeFailure(error, {
      hash: window.location.hash,
      site: new URL(import.meta.env.BASE_URL, window.location.origin).href,
      version: __APP_VERSION__,
    });
    if (!failure) return;
    const body = JSON.stringify(failure);
    if (told.has(body) || told.size >= PER_VISIT) return;
    told.add(body);
    // Best effort: a report that fails must never become a failure of its own.
    fetch(`${origin}/errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    }).catch(() => undefined);
  };
  window.addEventListener('error', (event) => tell(event.error));
  window.addEventListener('unhandledrejection', (event) => tell(event.reason));
}
