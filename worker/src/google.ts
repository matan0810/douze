import { isBack, parseCodeBody } from '../../shared/accounts';
import { LIMITS } from '../../shared/config';
import { newId, isSecret } from '../../shared/ids';
import { cleanName } from '../../shared/names';
import { hashToken, newToken } from '../../shared/tokens';
import { signedIn } from './auth';
import type { Env } from './env';
import { body } from './groups';
import { HttpError, json } from './http';
import { namesAdmin } from './official';
import { keyed } from './pepper';
import { address, hit } from './rate';
import { isPaused } from './site';
import { first, int, text } from './sql';

/**
 * Sign in with Google, by the owner's one method for every site (SERVER.md in the template,
 * "Sign-in"): the authorization-code flow with PKCE, run by this Worker with its own client
 * secret. The site only navigates: to `/auth/google`, then Google, back to the callback, and
 * home with a one-time code, which it exchanges for a session. No script of Google's runs on
 * the site. The Worker keeps no name and no email: an account is the keyed hash of Google's
 * id, and the email is used once, to give a waiting name to its person.
 */
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
export const SIGN_IN_MS = 10 * 60 * 1000;
const CODE_MS = 2 * 60 * 1000;
const SESSION_MS = 365 * 24 * 60 * 60 * 1000;
const TIMEOUT = 8000;

function redirect(to: string): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: to, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

/** PKCE's S256 challenge of a verifier (RFC 7636). */
export async function challenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

/** The site's address for a hash path; sign-in sends people here and nowhere else. */
function toSite(env: Env, path: string): string {
  if (!env.SITE_URL) throw new HttpError(503, 'Sign-in is not set up', 'service-full');
  return `${env.SITE_URL}#${path}`;
}

const callbackUrl = (request: Request): string =>
  `${new URL(request.url).origin}/auth/google/callback`;

/** GET /auth/google?back=<path>: off to Google, to come back to `back` on the site. */
export async function startSignIn(request: Request, env: Env): Promise<Response> {
  const asked = new URL(request.url).searchParams.get('back');
  const back = isBack(asked) ? asked : '/';
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET)
    return redirect(toSite(env, '/signed-in/unavailable'));
  await hit(env, 'signin', address(request), LIMITS.signInsPerHour, 60 * 60);
  const state = newToken();
  const nonce = newToken();
  const verifier = newToken();
  await env.DB.prepare(
    'INSERT INTO sign_ins (state_hash, nonce, verifier, back, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)',
  )
    .bind(await keyed(env, state), nonce, verifier, back, Date.now() + SIGN_IN_MS)
    .run();
  const url = new URL(env.GOOGLE_AUTH_URL ?? AUTH_URL);
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: callbackUrl(request),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: await challenge(verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return redirect(url.toString());
}

interface Claims {
  sub: string;
  email: string;
  name: string;
}

/**
 * The id token Google's token endpoint answered with, over TLS directly to this Worker: its
 * claims are checked (issuer, audience, expiry, nonce, verified email) as OpenID Connect asks;
 * the signature need not be, for a token received from the endpoint itself.
 */
function claimsOf(idToken: unknown, clientId: string, nonce: string): Claims | undefined {
  if (typeof idToken !== 'string') return undefined;
  const part = idToken.split('.')[1];
  if (!part) return undefined;
  let payload: unknown;
  try {
    const bytes = Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
      c.charCodeAt(0),
    );
    payload = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
  if (typeof payload !== 'object' || payload === null) return undefined;
  const c: Record<string, unknown> = Object.fromEntries(Object.entries(payload));
  const verified = c.email_verified === true || c.email_verified === 'true';
  const email = typeof c.email === 'string' ? c.email.toLowerCase() : '';
  if (
    typeof c.iss !== 'string' ||
    !ISSUERS.includes(c.iss) ||
    c.aud !== clientId ||
    typeof c.exp !== 'number' ||
    c.exp * 1000 < Date.now() ||
    c.nonce !== nonce ||
    !verified ||
    typeof c.sub !== 'string' ||
    !c.sub ||
    c.sub.length > 100 ||
    !email ||
    email.length > 200
  )
    return undefined;
  const given = typeof c.given_name === 'string' ? c.given_name : c.name;
  const name = cleanName(typeof given === 'string' ? given : '', 30);
  return { sub: c.sub, email, name: name || 'Douze' };
}

/**
 * The account of a Google identity, made on the first sign-in: its id is the keyed hash of
 * Google's, with nothing else about the person. A name waiting for this email (the seeded
 * archive group's owner, kept as the email's SHA-256) is theirs now; the email itself is
 * never stored.
 */
async function accountFor(env: Env, claims: Claims): Promise<string> {
  const sql = env.DB;
  const now = Date.now();
  const identity = await keyed(env, `google:${claims.sub}`);
  const row = await first(
    sql.prepare('SELECT id FROM accounts WHERE google_sub = ?1').bind(identity),
  );
  const id = row ? text(row, 'id') : newId();
  await sql.batch([
    sql
      .prepare(
        `INSERT INTO accounts (id, google_sub, created_at, last_seen_at) VALUES (?1, ?2, ?3, ?3)
         ON CONFLICT (google_sub) DO UPDATE SET last_seen_at = excluded.last_seen_at`,
      )
      .bind(id, identity, now),
    sql
      .prepare(
        `UPDATE members SET account_id = ?1, claim_email = NULL
         WHERE claim_email = ?2 AND account_id IS NULL
           AND group_id NOT IN (SELECT group_id FROM members WHERE account_id = ?1)`,
      )
      .bind(id, await hashToken(claims.email)),
  ]);
  return id;
}

/** GET /auth/google/callback: Google's answer. */
export async function finishSignIn(request: Request, env: Env): Promise<Response> {
  const sql = env.DB;
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: secret } = env;
  const params = new URL(request.url).searchParams;
  const state = params.get('state') ?? '';
  if (!clientId || !secret || !isSecret(state))
    throw new HttpError(400, 'Bad request', 'bad-request');
  const pending = await first(
    sql
      .prepare(
        'DELETE FROM sign_ins WHERE state_hash = ?1 RETURNING nonce, verifier, back, expires_at',
      )
      .bind(await keyed(env, state)),
  );
  // A state is good once: a replayed or forged one finds nothing.
  if (!pending || int(pending, 'expires_at') < Date.now())
    return redirect(toSite(env, '/signed-in/expired'));
  const failed = () => redirect(toSite(env, '/signed-in/failed'));
  const code = params.get('code') ?? '';
  if (params.has('error') || !code || code.length > 2000) return failed();
  let answer: unknown;
  try {
    const response = await fetch(env.GOOGLE_TOKEN_URL ?? TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: secret,
        redirect_uri: callbackUrl(request),
        grant_type: 'authorization_code',
        code_verifier: text(pending, 'verifier'),
      }).toString(),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    answer = response.ok ? await response.json() : undefined;
  } catch {
    return failed();
  }
  const token =
    typeof answer === 'object' && answer !== null && 'id_token' in answer ? answer.id_token : null;
  const claims = claimsOf(token, clientId, text(pending, 'nonce'));
  if (!claims) return failed();
  // Paused for everyone but the admin, who has to get in to let the others in again.
  if ((await isPaused(sql, 'signIn')) && !namesAdmin(env, await keyed(env, `google:${claims.sub}`)))
    return redirect(toSite(env, '/signed-in/paused'));
  const account = await accountFor(env, claims);
  const loginCode = newToken();
  await sql
    .prepare(
      'INSERT INTO login_codes (code_hash, account_id, expires_at, name, back) VALUES (?1, ?2, ?3, ?4, ?5)',
    )
    .bind(
      await keyed(env, loginCode),
      account,
      Date.now() + CODE_MS,
      claims.name,
      text(pending, 'back'),
    )
    .run();
  return redirect(toSite(env, `/signed-in/${loginCode}`));
}

/** POST /auth/session: the code from the address, once, for a session on this device. */
export async function collectSession(request: Request, env: Env): Promise<Response> {
  const sql = env.DB;
  await hit(env, 'collect', address(request), LIMITS.signInsPerHour * 3, 60 * 60);
  const { code } = await body(request, parseCodeBody);
  const row = await first(
    sql
      .prepare(
        'DELETE FROM login_codes WHERE code_hash = ?1 RETURNING account_id, expires_at, name, back',
      )
      .bind(await keyed(env, code)),
  );
  if (!row || int(row, 'expires_at') < Date.now())
    throw new HttpError(401, 'Not signed in', 'unauthorized');
  const token = newToken();
  const now = Date.now();
  await sql.batch([
    sql
      .prepare(
        'INSERT INTO sessions (token_hash, account_id, created_at, seen_at, expires_at) VALUES (?1, ?2, ?3, ?3, ?4)',
      )
      .bind(await keyed(env, token), text(row, 'account_id'), now, now + SESSION_MS),
    sql
      .prepare('UPDATE accounts SET last_seen_at = ?1 WHERE id = ?2')
      .bind(now, text(row, 'account_id')),
  ]);
  const back = text(row, 'back');
  return json({ token, name: text(row, 'name'), ...(isBack(back) ? { back } : {}) }, 201);
}

/** Ends this session: the token stops working at once, on this device and anywhere it was. */
export async function signOut(request: Request, env: Env): Promise<Response> {
  const who = await signedIn(request, env);
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(who.tokenHash).run();
  return new Response(null, { status: 204 });
}
