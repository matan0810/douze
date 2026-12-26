import { pathToFileURL } from 'node:url';
import { ask, databaseUrl, issuesOf, items, openIssue, query } from './watch.ts';

/**
 * Tells the owner of failures, of the server and of the site on people's devices, since nobody
 * opens the admin's screen to look for them. Run by .github/workflows/usage.yml once a day: one
 * issue for whatever was not told of before, and in January and in July a reminder of the ones
 * still open. Closing an issue is what marks it handled. No failures, no issues.
 *
 *   CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node scripts/failures.ts <database>
 */
export interface Told {
  number: number;
  title: string;
  body: string;
  open: boolean;
}

export const LABEL = 'failures';
const REMINDER = 'Failures not handled yet';
/** The months that remind, the first and the seventh. */
const REMINDS = [1, 7];
/** A bad day is one readable issue; the rest of it is told the next day. */
const AT_ONCE = 20;

/** One failure as a line of an issue: nothing in it can be more than plain text there. */
export function failureLine(what: string): string {
  return `\`${what.replace(/[^\w :/.·-]/g, '')}\``;
}

/** The failures no issue has told of, in one issue, or undefined when there are none. */
export function fresh(failures: readonly string[], told: readonly Told[], day: string) {
  const known = told.map((issue) => issue.body).join('\n');
  const lines = [...new Set(failures.map(failureLine))].filter((line) => !known.includes(line));
  if (lines.length === 0) return undefined;
  return {
    title: `New failures, ${day}`,
    body: `${lines
      .slice(0, AT_ONCE)
      .map((line) => `- ${line}`)
      .join(
        '\n',
      )}\n\nHow often and when is on the admin's screen, under Health. Close this issue once handled: what stays open is told again in January and in July.`,
  };
}

/** In January and in July, once: what is still open; undefined when nothing is. */
export function reminder(told: readonly Told[], day: string) {
  const month = day.slice(0, 7);
  const title = `${REMINDER}, ${month}`;
  const open = told.filter((issue) => issue.open && !issue.title.startsWith(REMINDER));
  if (!REMINDS.includes(Number(month.slice(5))) || open.length === 0) return undefined;
  if (told.some((issue) => issue.title === title)) return undefined;
  return { title, body: open.map(({ number }) => `- #${number}`).join('\n') };
}

export const FAILURES = `
  SELECT 'server · ' || path || ' · ' || kind AS what, last_at FROM server_errors
  UNION ALL
  SELECT 'device · ' || screen || ' · ' || kind || ' · ' || version || ' · ' || place, last_at
  FROM device_errors
  UNION ALL
  -- That someone wrote, and never what: these issues are public.
  SELECT 'report · ' || date(at / 1000, 'unixepoch'), MAX(at) FROM reports GROUP BY 1
  ORDER BY last_at DESC`;

async function main() {
  const { CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GH_TOKEN, GH_REPO } = process.env;
  const [database] = process.argv.slice(2);
  if (!database) throw new Error('Usage: node scripts/failures.ts <database>');
  if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ACCOUNT_ID)
    return console.log('::notice::Cloudflare secrets are not set; nothing to read.');
  const url = await databaseUrl(database, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN);
  const rows = await query(url, CLOUDFLARE_API_TOKEN, FAILURES);
  const failures = rows.flatMap(({ what }) => (typeof what === 'string' ? [what] : []));
  console.log(`${failures.length} failures kept`);
  if (!GH_TOKEN || !GH_REPO) return;
  const answer = await ask(`${issuesOf(GH_REPO)}?labels=${LABEL}&state=all&per_page=100`, GH_TOKEN);
  const told = items(answer).map((issue): Told => ({
    number: Number(issue.number),
    title: String(issue.title),
    body: typeof issue.body === 'string' ? issue.body : '',
    open: issue.state === 'open',
  }));
  const day = new Date().toISOString().slice(0, 10);
  for (const issue of [reminder(told, day), fresh(failures, told, day)])
    if (issue) await openIssue(GH_REPO, GH_TOKEN, { ...issue, label: LABEL });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
