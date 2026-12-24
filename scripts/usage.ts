import { pathToFileURL } from 'node:url';
import { FREE } from '../shared/free.ts';

/**
 * How close is the site to what is free? Run by .github/workflows/usage.yml once a day: for
 * each line crossed (DESIGN.md, section 4, "The site's admin") it opens one issue, which
 * GitHub tells the owner of on the phone. Numbers alone: nobody's name or data is read.
 *
 *   CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node scripts/usage.ts <database>
 */
export interface Usage {
  groups: number;
  databaseBytes: number;
  /** Yesterday, by the server's clock (UTC); undefined where the token may not read it. */
  day?: { requests: number; rowsRead: number; rowsWritten: number } | undefined;
}

export interface Crossed {
  title: string;
  body: string;
  /** Growth is told once for good; a busy day again when it comes back after a month. */
  once: boolean;
}

const GROUPS = [100, 250, 500, 1000, 1500];
/** Past the last of them, every this many. */
const GROUPS_STEP = 100;
const SHARES = [50, 80];

const count = (n: number) => n.toLocaleString('en');

/** The highest line this many groups have crossed. */
export function groupLine(groups: number): number | undefined {
  const last = GROUPS[GROUPS.length - 1] ?? 0;
  if (groups >= last + GROUPS_STEP) return groups - (groups % GROUPS_STEP);
  return GROUPS.filter((line) => groups >= line).at(-1);
}

/** Every line crossed now, the highest of each measure alone. */
export function crossed({ groups, databaseBytes, day }: Usage): Crossed[] {
  const share = (name: string, used: number, free: number, once: boolean): Crossed[] => {
    const line = SHARES.filter((percent) => used * 100 >= free * percent).at(-1);
    if (!line) return [];
    return [
      {
        title: `Usage: ${name} passed ${line}% of the free plan`,
        body: `${count(used)} of the ${count(free)} Cloudflare's free plan allows. Past all of it the server refuses${once ? ' to keep anything new' : ' until midnight UTC'}.`,
        once,
      },
    ];
  };
  const line = groupLine(groups);
  return [
    ...(line
      ? [
          {
            title: `Usage: ${count(line)} groups`,
            body: `There are ${count(groups)} groups on the site.`,
            once: true,
          },
        ]
      : []),
    ...share('the database', databaseBytes, FREE.databaseBytes, true),
    ...(day
      ? [
          ...share('requests in a day', day.requests, FREE.requestsPerDay, false),
          ...share('rows read in a day', day.rowsRead, FREE.rowsReadPerDay, false),
          ...share('rows written in a day', day.rowsWritten, FREE.rowsWrittenPerDay, false),
        ]
      : []),
  ];
}

export interface Told {
  title: string;
  open: boolean;
  createdAt: number;
}

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

/** The lines the owner was not told of yet, from the issues opened so far. */
export function untold(lines: readonly Crossed[], issues: readonly Told[], now: number): Crossed[] {
  return lines.filter(
    (line) =>
      !issues.some(
        (issue) =>
          issue.title === line.title &&
          (line.once || issue.open || now - issue.createdAt < MONTH_MS),
      ),
  );
}

type Json = Record<string, unknown>;
const isJson = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const items = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isJson) : []);
/** A number at a path of keys, where a list means its first item. */
export function numberAt(value: unknown, ...path: string[]): number | undefined {
  let at: unknown = value;
  for (const key of path) {
    if (Array.isArray(at)) at = at[0];
    at = isJson(at) ? at[key] : undefined;
  }
  return typeof at === 'number' && Number.isFinite(at) ? at : undefined;
}

async function ask(url: string, token: string, body?: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`${new URL(url).pathname} answered ${response.status}`);
  return response.json();
}

const CLOUDFLARE = 'https://api.cloudflare.com/client/v4';
const DAY_QUERY = `query ($account: string!, $day: Date!, $start: Time!, $end: Time!) {
  viewer { accounts(filter: { accountTag: $account }) {
    workersInvocationsAdaptive(limit: 1, filter: { datetime_geq: $start, datetime_lt: $end }) {
      sum { requests }
    }
    d1AnalyticsAdaptiveGroups(limit: 1, filter: { date_geq: $day, date_leq: $day }) {
      sum { rowsRead rowsWritten }
    }
  } }
}`;

/** Yesterday's numbers of the whole account, which is what the free plan counts. */
async function yesterday(account: string, token: string): Promise<Usage['day']> {
  const day = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  const variables = { account, day, start: `${day}T00:00:00Z`, end: `${today}T00:00:00Z` };
  const answer = await ask(`${CLOUDFLARE}/graphql`, token, { query: DAY_QUERY, variables });
  if (!isJson(answer) || !isJson(answer.data))
    throw new Error('the analytics refused: the token lacks "Account Analytics: Read"');
  const sum = (set: string, key: string) =>
    // A day with nothing in it has no row.
    numberAt(answer, 'data', 'viewer', 'accounts', set, 'sum', key) ?? 0;
  return {
    requests: sum('workersInvocationsAdaptive', 'requests'),
    rowsRead: sum('d1AnalyticsAdaptiveGroups', 'rowsRead'),
    rowsWritten: sum('d1AnalyticsAdaptiveGroups', 'rowsWritten'),
  };
}

async function measure(name: string, account: string, token: string): Promise<Usage> {
  const databases = `${CLOUDFLARE}/accounts/${account}/d1/database`;
  const list = await ask(`${databases}?name=${encodeURIComponent(name)}`, token);
  const id = items(isJson(list) ? list.result : null).find((d) => d.name === name)?.uuid;
  if (typeof id !== 'string') throw new Error(`No D1 database "${name}"`);
  const sql = 'SELECT COUNT(*) AS n FROM groups';
  const [about, rows, day] = await Promise.all([
    ask(`${databases}/${id}`, token),
    ask(`${databases}/${id}/query`, token, { sql }),
    yesterday(account, token).catch((error: unknown) => {
      console.log(`::warning::No daily numbers: ${error instanceof Error ? error.message : ''}`);
      return undefined;
    }),
  ]);
  const databaseBytes = numberAt(about, 'result', 'file_size');
  const groups = numberAt(rows, 'result', 'results', 'n');
  if (databaseBytes === undefined || groups === undefined)
    throw new Error('Cloudflare answered in a shape this script does not know');
  return { groups, databaseBytes, day };
}

async function main() {
  const { CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GH_TOKEN, GH_REPO } = process.env;
  const [database] = process.argv.slice(2);
  if (!database) throw new Error('Usage: node scripts/usage.ts <database>');
  if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ACCOUNT_ID)
    return console.log('::notice::Cloudflare secrets are not set; nothing to measure.');
  const usage = await measure(database, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN);
  console.log(JSON.stringify(usage));
  const lines = crossed(usage);
  if (!lines.length || !GH_TOKEN || !GH_REPO) return;
  const issues = `https://api.github.com/repos/${GH_REPO}/issues`;
  const told = items(await ask(`${issues}?labels=usage&state=all&per_page=100`, GH_TOKEN)).map(
    (issue): Told => ({
      title: String(issue.title),
      open: issue.state === 'open',
      createdAt: Date.parse(String(issue.created_at)),
    }),
  );
  for (const { title, body } of untold(lines, told, Date.now()))
    await ask(issues, GH_TOKEN, { title, body, labels: ['usage'] });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
