import { newId } from '../../shared/ids';
import {
  parseReport,
  parseReports,
  REPORTS_KEPT,
  REPORTS_PER_DAY,
  type KeptReport,
} from '../../shared/reports';
import { signedIn } from './auth';
import type { Env } from './env';
import { body } from './groups';
import { HttpError, json } from './http';
import { admin, adminWrites } from './official';
import { hit } from './rate';
import { all, first, int } from './sql';

const DAY = 24 * 60 * 60;

/**
 * POST /reports: what a signed-in person wrote of something that went wrong. The account is
 * counted against the day's limit, under a keyed hash, and is not kept with the report.
 */
export async function sendReport(request: Request, env: Env): Promise<Response> {
  const who = await signedIn(request, env);
  const { words, screen, version } = await body(request, parseReport);
  await hit(env, 'words', who.account.id, REPORTS_PER_DAY, DAY);
  const kept = await first(env.DB.prepare('SELECT COUNT(*) AS n FROM reports'));
  if (kept && int(kept, 'n') >= REPORTS_KEPT)
    throw new HttpError(429, 'Too many reports are waiting', 'rate-limited');
  await env.DB.prepare(
    'INSERT INTO reports (id, words, screen, version, at) VALUES (?1, ?2, ?3, ?4, ?5)',
  )
    .bind(newId(), words, screen, version, Date.now())
    .run();
  return new Response(null, { status: 204 });
}

async function list(env: Env): Promise<Response> {
  const rows = await all(
    env.DB.prepare('SELECT id, words, screen, version, at FROM reports ORDER BY at DESC'),
  );
  return json((parseReports(rows) ?? []) satisfies KeptReport[]);
}

/** GET /admin/reports */
export async function readReports(request: Request, env: Env): Promise<Response> {
  await admin(request, env);
  return list(env);
}

/** DELETE /admin/reports/:id: handled, and so gone. */
export async function deleteReport(request: Request, env: Env, id: string): Promise<Response> {
  const sql = await adminWrites(request, env);
  await sql.prepare('DELETE FROM reports WHERE id = ?1').bind(id).run();
  return list(env);
}
