/** What the scheduled checks share (`usage.ts`, `failures.ts`, `uptime.ts`): asking Cloudflare and GitHub. */
export type Json = Record<string, unknown>;

export const isJson = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const items = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isJson) : []);

export const CLOUDFLARE = 'https://api.cloudflare.com/client/v4';

export async function ask(
  url: string,
  token: string,
  body?: unknown,
  method = body === undefined ? 'GET' : 'POST',
): Promise<unknown> {
  const response = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`${new URL(url).pathname} answered ${response.status}`);
  return response.json();
}

/** The address of a D1 database in Cloudflare's API, found by its name. */
export async function databaseUrl(name: string, account: string, token: string): Promise<string> {
  const databases = `${CLOUDFLARE}/accounts/${account}/d1/database`;
  const list = await ask(`${databases}?name=${encodeURIComponent(name)}`, token);
  const id = items(isJson(list) ? list.result : null).find((d) => d.name === name)?.uuid;
  if (typeof id !== 'string') throw new Error(`No D1 database "${name}"`);
  return `${databases}/${id}`;
}

/** The rows of one read of the database. */
export async function query(database: string, token: string, sql: string): Promise<Json[]> {
  const answer = await ask(`${database}/query`, token, { sql });
  const [first] = items(isJson(answer) ? answer.result : null);
  if (!first || !Array.isArray(first.results))
    throw new Error('Cloudflare answered in a shape this script does not know');
  return items(first.results);
}

export const issuesOf = (repo: string) => `https://api.github.com/repos/${repo}/issues`;

/** Opens an issue in the owner's name to handle, which GitHub tells them of. */
export async function openIssue(
  repo: string,
  token: string,
  { title, body, label }: { title: string; body: string; label: string },
): Promise<void> {
  const [owner = ''] = repo.split('/');
  await ask(issuesOf(repo), token, { title, body, labels: [label], assignees: [owner] });
}
