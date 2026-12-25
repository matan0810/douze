// What every step of the browser test shares: the built site, served, with the real server
// (api.mjs); a browser that notes every problem; and the checks of a screen.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import { PRIVACY_PAGE as PRIVACY } from '../../shared/privacyPage.ts';
import { startApi } from './api.mjs';

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url)));
export const { version } = await read('../../package.json');
const AXE = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** Builds and serves the site, runs the real server, and opens the browser for the steps. */
export async function start() {
  // The site as built for the browser test: the same production build, with the local
  // server's address (.env.e2e), into its own folder.
  await build({ mode: 'e2e', logLevel: 'warn', build: { outDir: 'dist-e2e' } });
  const api = await startApi();
  const server = await preview({
    build: { outDir: 'dist-e2e' },
    preview: { port: 0 },
    logLevel: 'silent',
  });
  const url = server.resolvedUrls.local[0];
  api.allow(new URL(url).origin);
  const browser = await chromium.launch();
  const problems = [];
  const step = (name) => console.log(`ok  ${name}`);

  // `refusals`: the browser logs a server's 4xx as a console error; a step that expects one
  // (an old invitation) says so, and only those are let through.
  const open = async (options, tag, { refusals = false, expected } = {}) => {
    const context = await browser.newContext(options);
    // A broken step fails in seconds, not after Playwright's half-minute wait.
    context.setDefaultTimeout(15_000);
    // Requests are watched, not intercepted: interception would answer the browser's CORS
    // preflight itself and hide a server that refuses it. The policy blocks other hosts.
    context.on('request', (request) => {
      if (new URL(request.url()).hostname !== 'localhost' && !request.url().startsWith(PRIVACY))
        problems.push(`${tag}: request to another host ${request.url()}`);
    });
    // The one page of another address; a stand-in, so that no test needs the network.
    await context.route(`${PRIVACY}*`, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<h1>The shared page</h1>' }),
    );
    await context.exposeFunction('__cspViolation', (what) =>
      problems.push(`${tag}: blocked by the CSP: ${what}`),
    );
    await context.addInitScript(() =>
      document.addEventListener('securitypolicyviolation', (e) =>
        window.__cspViolation(`${e.violatedDirective} ${e.blockedURI}`),
      ),
    );
    // What the site asks before an act is agreed to, unless a word has to be typed.
    await context.addInitScript(() =>
      new MutationObserver(() =>
        document
          .querySelector('dialog[role=alertdialog][open] button[type=submit]:enabled')
          ?.click(),
      ).observe(document, {
        subtree: true,
        childList: true,
        attributeFilter: ['open', 'disabled'],
      }),
    );
    const page = await context.newPage();
    page.on('pageerror', (error) => {
      if (!expected?.test(error.message)) problems.push(`${tag}: ${error.message}`);
    });
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      if (refusals && /status of 4\d\d/.test(m.text())) return;
      if (expected?.test(m.text())) return;
      problems.push(`${tag}: console ${m.text()} ${m.location().url}`);
    });
    const talk = { waiting: new Set(), last: 0 };
    const heard = (change) => (request) => {
      // What a page leaves behind when it is loaded anew may never report its end.
      if (change === 'add' && request.isNavigationRequest()) talk.waiting.clear();
      talk.waiting[change](request);
      talk.last = Date.now();
    };
    page.on('request', heard('add'));
    page.on('requestfinished', heard('delete'));
    page.on('requestfailed', heard('delete'));
    talks.set(page, talk);
    return { context, page };
  };
  // Every request answered, and none sent for longer than the site waits before it reads a
  // change back. A read still on its way when what it asks for is deleted is rightly refused.
  const talks = new Map();
  const settled = async (page, until = Date.now() + 15_000) => {
    const { waiting, last } = talks.get(page);
    if (!waiting.size && Date.now() - last > 250) return;
    assert.ok(Date.now() < until, `still waiting for ${[...waiting].map((r) => r.url())}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
    return settled(page, until);
  };
  const noOverflow = async (page, where) => {
    // Against the device's own width: a phone widens its window to whatever sticks out.
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    const extra = wide - page.viewportSize().width;
    assert.ok(extra <= 0, `${where}: the page is ${extra}px wider than the screen`);
  };

  // The screen passes axe-core's rules: contrast, names, roles, headings, landmarks.
  const accessible = async (page, where) => {
    // Run by the test tool, not by the page: the page's policy allows no such script.
    await page.evaluate(`${AXE};0`);
    const found = await page.evaluate(async () => {
      // Nothing is read halfway through fading in; what turns for ever is not waited for.
      const passing = document
        .getAnimations()
        .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime));
      await Promise.allSettled(passing.map((a) => a.finished));
      const { violations } = await window.axe.run(document, { resultTypes: ['violations'] });
      return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    });
    assert.deepEqual(found, [], `${where}: accessibility`);
  };

  // Signing in as someone: the Worker's real flow, with the browser test's own Google.
  const signIn = async (page, email, name) => {
    api.signInAs(email, name);
    const button = page.getByRole('button', { name: /Google/ });
    await button.click();
    await button.waitFor({ state: 'detached' });
  };
  /** The group's name in the bar: it opens the menu of the groups. */
  const pill = (page, name) =>
    page.getByRole('banner').getByRole('button', { name: `הקבוצה: ${name}` });
  const inMenu = (page, name) =>
    page.locator('[popover]:popover-open').getByRole('link', { name, exact: true });
  const account = (page) => page.getByRole('banner').getByRole('button', { name: /החשבון של/ });

  const base = `${url}#`;
  const atHash = async (page, hash) => {
    await page.waitForFunction((h) => window.location.hash === h, hash);
  };

  const close = async () => {
    await browser.close();
    await new Promise((resolve) => server.httpServer.close(resolve));
    await api.close();
  };
  return {
    url,
    base,
    api,
    problems,
    step,
    open,
    settled,
    noOverflow,
    accessible,
    signIn,
    pill,
    inMenu,
    account,
    atHash,
    close,
  };
}
