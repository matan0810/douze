import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { serverOrigin } from '../shared/origin.ts';
import { ask, isJson, issuesOf, items, openIssue } from './watch.ts';

/**
 * Is the site up? Run by .github/workflows/uptime.yml once a week. Down on every try, an issue
 * is opened, which GitHub tells the owner of on the phone; up again, the issue is closed. One
 * outage is one issue.
 *
 *   API_URL=https://… node scripts/uptime.ts
 */
const LABEL = 'site-down';
const TRIES = 4;
const BETWEEN_MS = 45_000;

/** What is wrong with an answer, or undefined when it is as it should be. */
export type Check = (status: number, body: string) => string | undefined;

export const pageCheck: Check = (status, body) =>
  status !== 200
    ? `answered ${status}`
    : body.includes('<div id="root">')
      ? undefined
      : 'answered with another page';

/** The server is up only when its database is too (worker/src/app.ts). */
export const healthCheck: Check = (status, body) =>
  status === 200 && body.includes('"ok":true') ? undefined : `answered ${status}`;

/** What to do with the outage's issue: open one, close the open one, or nothing. */
export const nextStep = (down: boolean, open: boolean): 'open' | 'close' | 'none' =>
  down === open ? 'none' : down ? 'open' : 'close';

export interface Target {
  name: string;
  url: string;
  check: Check;
}

/** What to ask for: the site, and its server where the build has one. */
export function targets(homepage: string, api: unknown): Target[] {
  const all = [{ name: 'The site', url: `${homepage.replace(/\/$/, '')}/`, check: pageCheck }];
  const origin = serverOrigin(api);
  if (origin) all.push({ name: 'The server', url: `${origin}/health`, check: healthCheck });
  return all;
}

async function problemOf({ name, url, check }: Target): Promise<string[]> {
  const problem = await fetch(url, { signal: AbortSignal.timeout(15_000), cache: 'no-store' })
    .then(async (answer) => check(answer.status, await answer.text()))
    .catch(() => 'did not answer');
  return problem ? [`${name} (${url}) ${problem}.`] : [];
}

async function main() {
  const pkg: unknown = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
  );
  if (!isJson(pkg) || typeof pkg.homepage !== 'string') throw new Error('No homepage');
  const all = targets(pkg.homepage, process.env.API_URL);
  if (all.length < 2) console.log('::warning::API_URL is not set: only the site is checked.');
  let problems: string[] = [];
  for (let i = 0; i < TRIES; i++) {
    if (i) await new Promise((done) => setTimeout(done, BETWEEN_MS));
    problems = (await Promise.all(all.map(problemOf))).flat();
    if (!problems.length) break;
    console.log(`try ${i + 1}: ${problems.join(' ')}`);
  }
  console.log(problems.length ? 'Down.' : 'Up.');
  const { GH_TOKEN, GH_REPO } = process.env;
  if (!GH_TOKEN || !GH_REPO) return;

  const known = items(await ask(`${issuesOf(GH_REPO)}?labels=${LABEL}&state=open`, GH_TOKEN));
  const issue = known.map((i) => i.number).find((n) => typeof n === 'number');
  const step = nextStep(problems.length > 0, issue !== undefined);
  if (step === 'open')
    await openIssue(GH_REPO, GH_TOKEN, {
      title: 'The site is down',
      label: LABEL,
      body: `${problems.map((p) => `- ${p}`).join('\n')}\n\nChecked ${TRIES} times over a few minutes. What to do: \`CLAUDE.md\`, section 10. This issue closes itself once everything answers again.`,
    });
  else if (step === 'close')
    await ask(`${issuesOf(GH_REPO)}/${issue}`, GH_TOKEN, { state: 'closed' }, 'PATCH');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
