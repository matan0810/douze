import { DEVICE_ERRORS_KEPT, parseDeviceError, REPORTS_PER_HOUR } from '../../shared/deviceErrors';
import type { Env } from './env';
import { body } from './groups';
import { address, hit } from './rate';

/**
 * POST /errors: the site failed on someone's device. Open to anyone, since the way in can fail
 * too, so it is counted against the address, and the table cannot grow past its size.
 */
export async function reportDeviceError(request: Request, env: Env): Promise<Response> {
  await hit(env, 'report', address(request), REPORTS_PER_HOUR, 60 * 60);
  const { version, screen, kind, place } = await body(request, parseDeviceError);
  const now = Date.now();
  const known = await env.DB.prepare(
    `UPDATE device_errors SET count = count + 1, last_at = ?5
     WHERE version = ?1 AND screen = ?2 AND kind = ?3 AND place = ?4 RETURNING count`,
  )
    .bind(version, screen, kind, place, now)
    .all();
  if (known.results.length === 0)
    await env.DB.prepare(
      `INSERT INTO device_errors (version, screen, kind, place, count, last_at)
       SELECT ?1, ?2, ?3, ?4, 1, ?5 WHERE (SELECT COUNT(*) FROM device_errors) < ?6
       ON CONFLICT DO UPDATE SET count = count + 1, last_at = excluded.last_at`,
    )
      .bind(version, screen, kind, place, now, DEVICE_ERRORS_KEPT)
      .run();
  return new Response(null, { status: 204 });
}
