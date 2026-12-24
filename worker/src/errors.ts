import type { Sql } from './sql';

/**
 * Counts a failure of the server's own for the admin's screen: the address's shape and the
 * kind of error, with nothing about who met it. Best effort: the database may be what failed.
 */
export async function recordError(sql: Sql, path: string, kind: string): Promise<void> {
  try {
    await sql
      .prepare(
        `INSERT INTO server_errors (path, kind, count, last_at) VALUES (?1, ?2, 1, ?3)
         ON CONFLICT (path, kind) DO UPDATE SET count = count + 1, last_at = excluded.last_at`,
      )
      .bind(path.slice(0, 80), kind.slice(0, 60), Date.now())
      .run();
  } catch {
    // The request still gets its answer, and the log line is already out.
  }
}
