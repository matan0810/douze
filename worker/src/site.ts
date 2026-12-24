import {
  parseMessage,
  parseOnStage,
  type Brake,
  type SiteMessage,
  type SiteNews,
  type OnStage,
} from '../../shared/site';
import type { Env } from './env';
import { json } from './http';
import { all, first, int, text, type Sql, type Statement } from './sql';

/** What the site's admin set for everyone, as it stands now: read by every visitor. */

type Key = 'message' | 'song' | `pause.${Brake}`;

/** Sets one thing the admin says, until a time or until it is changed. */
export function setState(sql: Sql, key: Key, body: unknown, until: number | null): Statement {
  return sql
    .prepare(
      `INSERT INTO site_state (key, body, until) VALUES (?1, ?2, ?3)
       ON CONFLICT (key) DO UPDATE SET body = excluded.body, until = excluded.until`,
    )
    .bind(key, JSON.stringify(body), until);
}

export function clearState(sql: Sql, key: Key): Statement {
  return sql.prepare('DELETE FROM site_state WHERE key = ?1').bind(key);
}

/** A row that does not read is nothing said: the site works without it. */
function read<T>(raw: string, parse: (value: unknown) => T | undefined): T | null {
  try {
    return parse(JSON.parse(raw)) ?? null;
  } catch {
    return null;
  }
}

export async function stateNow(sql: Sql, now = Date.now()) {
  const rows = await all(
    sql.prepare('SELECT key, body FROM site_state WHERE until IS NULL OR until > ?1').bind(now),
  );
  const body = (key: Key) => {
    const row = rows.find((r) => r.key === key);
    return row ? text(row, 'body') : 'null';
  };
  const has = (key: Key) => rows.some((r) => r.key === key);
  const message: SiteMessage | null = read(body('message'), parseMessage);
  const song: OnStage | null = read(body('song'), parseOnStage);
  const news: SiteNews = { message, song };
  return { news, paused: { groups: has('pause.groups'), signIn: has('pause.signIn') } };
}

/**
 * GET /site: what everyone is told, signed in or not. It is asked for often on the night, so
 * it is one small read and never a write (DESIGN.md, "On stage now").
 */
export async function readSite(env: Env): Promise<Response> {
  return json((await stateNow(env.DB)).news);
}

export async function isPaused(sql: Sql, what: Brake): Promise<boolean> {
  const row = await first(
    sql.prepare('SELECT COUNT(*) AS n FROM site_state WHERE key = ?1').bind(`pause.${what}`),
  );
  return !!row && int(row, 'n') > 0;
}
