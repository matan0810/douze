import { describeFailure } from '../domain/failure';
import { apiOrigin } from './api';

/** A page that fails again and again is told of a few times, not forever. */
const PER_VISIT = 5;

const told = new Set<string>();

/**
 * Tells the server that the site failed on this device, so that the admin hears of it
 * (`shared/deviceErrors.ts`). Sent with no session, so nothing says whose device it was.
 */
export function tellFailure(error: unknown) {
  const origin = apiOrigin();
  if (!origin) return;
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
}

/** Tells of every error nothing caught; what a screen threw comes from `ErrorBoundary`. */
export function watchFailures() {
  window.addEventListener('error', (event) => tellFailure(event.error));
  window.addEventListener('unhandledrejection', (event) => tellFailure(event.reason));
}
