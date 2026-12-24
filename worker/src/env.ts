import type { Sql } from './sql';

/** What Cloudflare hands the Worker: the variables and bindings of `wrangler.jsonc`. */
export interface Env {
  /** The origins allowed to call the API from a browser, comma separated. */
  ALLOWED_ORIGINS: string;
  /** The D1 database (`worker/migrations/`). */
  DB: Sql;
  /** Google sign-in (an OAuth client of type "Web application"); both are secrets. */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Google's two addresses, overridable so tests and the browser test can stand in for it. */
  GOOGLE_AUTH_URL?: string;
  GOOGLE_TOKEN_URL?: string;
  /** The key every stored hash about a person is an HMAC under: made by the deploy, once. */
  ACCOUNT_PEPPER?: string;
  /**
   * The site's admin, by the account code `GET /me` tells them: a secret the deploy sets from the
   * repository's. Without it nobody is the admin, and nobody can become one from the site.
   */
  ADMIN_ACCOUNT?: string;
  /** The version this Worker was deployed at, and when (ms): set by the deploy. */
  VERSION?: string;
  DEPLOYED_AT?: string;
  /** The site's address, where sign-in sends people home (and only there). */
  SITE_URL?: string;
}
