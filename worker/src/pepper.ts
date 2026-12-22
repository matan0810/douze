import { hmac } from '../../shared/tokens';
import type { Env } from './env';
import { HttpError } from './http';

/** Shorter than this, the secret is not one the deploy made: refuse rather than hash weakly. */
const MIN_PEPPER = 32;

/**
 * The keyed hash every stored id, token, state and address goes through. Without the key it
 * refuses: a bare SHA-256 of an address or of Google's id could be found again by trying them.
 */
export async function keyed(env: Env, text: string): Promise<string> {
  const pepper = env.ACCOUNT_PEPPER;
  if (!pepper || pepper.length < MIN_PEPPER) throw new HttpError(503, 'Not configured');
  return hmac(pepper, text);
}
