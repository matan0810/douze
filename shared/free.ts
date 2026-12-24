/**
 * What Cloudflare's free plan allows (developers.cloudflare.com, "Limits" of Workers and D1,
 * read 2026-12-24): past a day's numbers the server refuses until midnight UTC. The admin's
 * screen and the daily check (`scripts/usage.ts`) both measure against these.
 */
export const FREE = {
  requestsPerDay: 100_000,
  rowsReadPerDay: 5_000_000,
  rowsWrittenPerDay: 100_000,
  databaseBytes: 500_000_000,
} as const;
