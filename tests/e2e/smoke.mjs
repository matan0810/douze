// Browser smoke test: drives the built site in a real Chromium, on a desktop and on an
// emulated phone, in Hebrew and English.
//
//   npm run build && npm run e2e
//
// It checks the build in dist/, then builds its own copy with the server's address
// (.env.e2e, into dist-e2e/) and runs the real Worker in Node on SQLite (api.mjs) for the
// groups. It fails on any page error, console error or Content Security Policy violation,
// on any request that leaves this machine, and on sideways scroll. It walks every screen
// and flow; extend it with a step for every new one.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium, devices } from 'playwright';
import { build, preview } from 'vite';
import { PRIVACY_PAGE as PRIVACY } from '../../shared/privacyPage.ts';
import { ARCHIVE_OWNER, startApi } from './api.mjs';

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url)));
const { version } = await read('../../package.json');
const AXE = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

async function main() {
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

  // ---------- The archive's group: every viewing screen reads it ----------
  let matanId = '';
  const viewing = async (page) => {
    const bar = page.getByRole('banner');
    await bar.getByRole('link', { name: 'הבית' }).click();
    const podium = page.getByRole('region', { name: 'הפודיום של הקבוצה' });
    // Until the ceremony is watched here, nothing says who won 2026: Matan's only title.
    await page.getByRole('heading', { level: 2, name: 'התוצאות הגיעו' }).waitFor();
    await podium.getByText('שתי אליפויות').waitFor();
    assert.equal(await podium.getByText('אליפות אחת').count(), 0);
    for (const hidden of ['/2026', '/2026/stats', '/2026/season']) {
      await page.goto(`${base}${hidden}`);
      await page.getByRole('heading', { level: 1, name: 'התוצאות הגיעו' }).waitFor();
      assert.equal(
        await page
          .getByRole('main')
          .getByText(/158|מתן/)
          .count(),
        0,
        `${hidden} keeps the secret`,
      );
    }
    await page.goto(`${base}/history`);
    const sealed = page.getByRole('listitem').filter({ hasText: '2026' });
    await sealed.getByText('טקס החשיפה מחכה לך').waitFor();
    assert.equal(await page.getByText(/158/).count(), 0, 'the history keeps the secret');
    await page.goto(`${base}/2026`);
    await page.getByRole('button', { name: 'ישר לתוצאות' }).click();
    await page.getByRole('heading', { level: 1, name: 'מתן' }).waitFor();
    await page.reload();
    await page.getByRole('heading', { level: 1, name: 'מתן' }).waitFor();
    await bar.getByRole('link', { name: 'הבית' }).click();
    step('invitation: the end is kept until the ceremony, everywhere, or skipped for good');

    for (const [i, [name, titles]] of [
      ['אורי', 'שתי אליפויות'],
      ['מתן', 'אליפות אחת'],
      ['עדי', 'שיא: מקום 2'],
    ].entries()) {
      const stands = podium.getByRole('listitem').nth(i);
      await stands.getByText(name, { exact: true }).waitFor();
      await stands.getByText(titles).waitFor();
    }
    await page.getByRole('heading', { level: 1, name: 'מי באמת מבין באירוויזיון?' }).waitFor();
    await page.getByRole('heading', { level: 2, name: 'השנה עוד לא נפתחה' }).waitFor();
    // The podium fills the stage: right under the title, and right over what waits.
    for (const [width, height] of [
      [390, 844],
      [1280, 800],
    ]) {
      const was = page.viewportSize();
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => {
        const at = (what) => document.querySelector(what)?.getBoundingClientRect();
        const [title, first] = [at('main h1'), at('main ol a[href*="/player/"] canvas')];
        const [floor, words] = [at('main section > div > ol'), at('main h2')];
        return (
          title &&
          first &&
          floor &&
          words &&
          first.top - title.bottom < 60 &&
          words.top - floor.bottom < 60 &&
          words.top > floor.bottom
        );
      });
      await page.setViewportSize(was);
    }
    // The ball is really drawn, and turns: two pictures of it a moment apart differ.
    const picture = () =>
      page.evaluate(() => document.querySelectorAll('canvas')[1].toDataURL().slice(-4000));
    const before = await picture();
    await page.waitForFunction(
      (was) => document.querySelectorAll('canvas')[1].toDataURL().slice(-4000) !== was,
      before,
    );
    await podium.getByRole('link', { name: /אורי/ }).click();
    await page.getByRole('dialog', { name: 'אורי' }).waitFor();
    await page.keyboard.press('Escape');
    step('home: the mirror ball turning, the podium by titles, and what waits for me');

    await page.goto(`${base}/2026`);
    await page.getByRole('heading', { level: 1, name: 'מתן' }).waitFor();
    await page.getByText('אליפות 2026').waitFor();
    const others = page.getByRole('list', { name: 'שאר השחקנים' });
    await others.getByRole('link', { name: /עדי/ }).getByText('2 · 145').waitFor();
    await others.getByRole('link', { name: /אורי/ }).getByText('3 · 139').waitFor();
    // The real order, with where each of the three had put every country.
    const order = page.getByRole('table', { name: 'מה ניחשנו, ומה קרה' });
    assert.equal(await order.getByRole('row').count(), 26, 'a row per country and a header');
    const romania = order.getByRole('row').filter({ hasText: 'רומניה' });
    assert.equal(await romania.getByText('בול').count(), 2);
    await page.getByRole('link', { name: 'מתן 158' }).click();
    await page.waitForFunction(() => /^#\/2026\/player\/[\w-]{22}$/.test(location.hash));
    matanId = await page.evaluate(() => location.hash.split('/').at(-1));
    const card = page.getByRole('dialog', { name: 'מתן' });
    await card.getByText('מקום 1 מתוך 3 · 158 נקודות').waitFor();
    await card.getByText('9 מתוך 10 בעשירייה הראשונה').waitFor();
    await card.getByText('אלוף!').waitFor();
    assert.equal(await card.getByRole('listitem').count(), 10);
    await card.getByText('הניקוד, מדינה אחר מדינה').click();
    assert.equal(await card.getByRole('row').count(), 26, 'a row per country and a header');
    await accessible(page, "a player's card, with its table open");
    await page.keyboard.press('Escape');
    await atHash(page, '#/2026');
    step('results: the champion on the stage, the others, the real order, and a card each');

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: /שיתוף הטבלה/ }).click();
    assert.equal((await download).suggestedFilename(), 'douze-2026.png');
    step('results: the table as an image');

    // As on a device that has not watched it yet: the ceremony itself opens the results.
    await page.evaluate(() => localStorage.removeItem('eurorank:watched'));
    await page.reload();
    await page.getByRole('heading', { level: 1, name: 'התוצאות הגיעו' }).waitFor();
    await page.getByRole('link', { name: 'טקס החשיפה' }).click();
    await atHash(page, '#/2026/reveal');
    const reveal = page.getByRole('main');
    const on = (name) => reveal.getByRole('button', { name, exact: true }).click();
    const title = (name) => reveal.getByRole('heading', { level: 1, name }).waitFor();
    await title(/שלושה שחקנים/);
    // Before the end a card says what they predicted, and nothing of how it went.
    await reveal.getByRole('button', { name: /מתן/ }).click();
    const early = page.getByRole('dialog', { name: 'מתן' });
    await early.getByText('הניחוש ל־2026').waitFor();
    assert.equal(await early.getByText(/נקודות|מקום/).count(), 0, 'the card keeps the secret');
    assert.equal(await early.getByText('בול', { exact: true }).count(), 0, 'and no hits');
    await page.keyboard.press('Escape');
    await on('מתחילים');
    // It goes on by itself, and can be held and skipped.
    await title(/מקום 25: בריטניה/);
    await title(/מקום 24:/);
    await on('דילוג לעשירייה הראשונה');
    await title(/מקום 10: יוון/);
    // A computer has room for the whole table and for the countries still hidden.
    const table = reveal.getByRole('region', { name: 'הטבלה עכשיו' });
    await table.getByRole('listitem').filter({ hasText: 'מתן' }).first().getByText('93').waitFor();
    await title(/מקום 9:/);
    await on('עצירה');
    await reveal.getByRole('button', { name: 'להמשיך לבד' }).waitFor();
    // Whatever the window's shape, a row keeps its name and its points inside it.
    for (const [width, height] of [
      [1200, 1500],
      [1280, 620],
      [1920, 1080],
      [1280, 800],
    ]) {
      await page.setViewportSize({ width, height });
      // The columns take a moment to their new height; then the way on is whole.
      await page.waitForFunction(
        () =>
          document.querySelector('main .stage-cta')?.getBoundingClientRect().bottom <= innerHeight,
        null,
        { timeout: 4000 },
      );
      const rows = await table.locator('ol > li:has(strong)').evaluateAll((all) =>
        all.map((li) => {
          const box = li.getBoundingClientRect();
          const points = li.querySelector('strong').getBoundingClientRect();
          const name = li.children[2];
          return {
            out: points.left < box.left || points.right > box.right,
            cut: name.scrollWidth > name.clientWidth,
          };
        }),
      );
      assert.equal(rows.length, 3);
      const what = `the live table at ${width}x${height}: ${JSON.stringify(rows)}`;
      assert.ok(!rows.some((r) => r.out || r.cut), what);
      if (process.env.SHOTS)
        await page.screenshot({ path: `${process.env.SHOTS}/table-${width}x${height}.png` });
    }
    const board = reveal.getByRole('region', { name: 'המדינות' });
    await board.getByText('יוון').waitFor();
    assert.equal(await board.getByText('עוד לא נחשפה').count(), 8);
    assert.equal(await board.getByText('בולגריה').count(), 0, 'the winner stays hidden');
    // The whole screen leaves only the stage, and the keyboard goes on from anywhere.
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await on('מסך מלא');
    await page.getByRole('banner').waitFor({ state: 'hidden' });
    await page.keyboard.press('ArrowLeft');
    await title(/מקום 8:/);
    await on('יציאה ממסך מלא');
    await page.getByRole('banner').waitFor();
    for (let place = 7; place >= 5; place--) await on(`מקום ${place}`);
    // From here the points are kept for the end: the table stays as it was.
    await reveal.getByRole('region', { name: 'הטבלה לפני 5 האחרונות' }).waitFor();
    await reveal.getByText('הנקודות נסתרות עד הסוף').waitFor();
    for (let place = 4; place >= 2; place--) await on(`מקום ${place}`);
    await on('ומי זכתה?');
    await title('בולגריה');
    const believers = reveal.getByRole('region', { name: 'מי האמין בה' });
    assert.match(await believers.getByRole('listitem').first().innerText(), /מתן/);
    await on('ועכשיו, השחקנים');
    await title('אורי');
    await reveal.getByText('139', { exact: true }).waitFor();
    await on('מחיאות כפיים');
    await on('רגע האמת');
    // The two still in stand together, and nothing says who it is.
    await title('נשארו שניים');
    for (const name of ['עדי', 'מתן']) await reveal.getByText(name, { exact: true }).waitFor();
    assert.equal(await reveal.getByText(/158|145/).count(), 0, 'the end stays open');
    // A tap is not enough: the light has to be held on.
    const hold = reveal.getByRole('button', { name: 'להחזיק, עד שהאור נדלק' });
    await hold.click();
    await hold.waitFor();
    const at = await hold.boundingBox();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await title('מתן');
    await page.mouse.up();
    await reveal.getByText('158', { exact: true }).waitFor();
    // Applause is light and sound here alone: nothing is sent.
    const sent = [];
    const listen = (r) => r.method() === 'POST' && sent.push(r.url());
    page.on('request', listen);
    await on('מחיאות כפיים');
    await on('השתקת הכפיים');
    await reveal.getByRole('button', { name: 'השמעת הכפיים' }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('eurorank:sound')), 'false');
    await on('מחיאות כפיים');
    page.off('request', listen);
    assert.deepEqual(sent, []);
    await on('כולם לבמה');
    await title('כל הכבוד!');
    assert.equal(await reveal.getByRole('listitem').count(), 3);
    await on('עוד פעם');
    await title(/שלושה שחקנים/);
    await page.goto(`${base}/2026`);
    await page.getByRole('heading', { level: 1, name: 'מתן' }).waitFor();
    step('reveal on a computer: the live table, the hidden places, full screen and keys');
    step('reveal: applause is heard and seen, and never sent');
    step('reveal: country by country to the winner, then the players, up to the champion');

    await page.goto(`${base}/2026/semi-1`);
    await page.getByRole('link', { name: 'חצי גמר 1', exact: true }).waitFor();
    const stage = page.getByRole('main');
    await stage.getByRole('heading', { level: 1, name: 'אורי' }).waitFor();
    await stage.getByText('18', { exact: true }).waitFor();
    const through = stage.getByRole('region', { name: 'מי עלה' });
    assert.equal(await through.getByRole('listitem').count(), 10);
    // Who had a country in 11th place is told from who had it among the ten.
    await through
      .getByText(/\(מקום 11\)/)
      .first()
      .waitFor({ state: 'attached' });
    assert.ok((await through.getByText('11', { exact: true }).count()) > 0);
    // A tap on a player opens what they picked: ten and the eleventh.
    await stage.getByRole('button', { name: /עדי/ }).click();
    const picked = page.getByRole('dialog', { name: 'עדי' });
    assert.equal(await picked.getByRole('listitem').count(), 11);
    await page.keyboard.press('Escape');
    await picked.waitFor({ state: 'hidden' });
    assert.equal(await page.getByRole('button', { name: /הבחירה/ }).count(), 0);
    assert.equal(await page.getByRole('link', { name: 'העונה', exact: true }).count(), 0);
    step('semis: the champion, who qualified and who had said so, and a card of each pick');

    // The earlier years are in the archive and have addresses of their own.
    await page.goto(`${base}/2024/semi-1`);
    await atHash(page, '#/2024/semi-1');
    // Everyone of a semi is on its page with their points: the first as the heading.
    const semi = page.getByRole('main');
    await semi.getByText('מתן').first().waitFor();
    await semi
      .getByText(/\b19\b/)
      .first()
      .waitFor();
    await page.goto(`${base}/2025/semi-1`);
    await atHash(page, '#/2025/semi-1');
    await semi.getByRole('heading', { name: 'מי עלה' }).waitFor();
    for (const name of ['אורי', 'מתן']) await semi.getByText(name).first().waitFor();
    step('earlier years: 2024 and 2025 open at their own addresses, with their semi tables');

    // Results are read only: the site's admin enters them.
    await page.goto(`${base}/2026`);
    await page.getByRole('table', { name: 'מה ניחשנו, ומה קרה' }).waitFor();
    for (const name of [/מצב לייב/, 'עריכה', /איפוס תוצאות/, /להזנת התוצאות/])
      assert.equal(await page.getByRole('button', { name }).count(), 0, `no ${name} button`);
    await page.goto(`${base}/2026/results`);
    await atHash(page, '#/2026');
    step('results: read only, no live mode and no editing');

    // A year that is over: its manager has nothing left to choose in it.
    await pill(page, 'החברים').click();
    await inMenu(page, /הקבוצה$/).click();
    await page.getByText('השנה הסתיימה, ואי אפשר לשנות בה יותר כלום.').waitFor();
    assert.equal(await page.getByRole('switch').count(), 0);
    step('manage: a year that is over offers nothing to change');

    await page.goto(`${base}/2026/stats`);
    const learned = page.getByRole('main');
    const story = learned.getByRole('list', { name: 'מה למדנו' });
    const told = learned.getByRole('heading', { level: 1 });
    await told.waitFor();
    // One thing learned at a time, to the last and round again; each can be asked for.
    const firstTold = await told.innerText();
    await learned.getByRole('button', { name: 'ומה עוד?' }).click();
    await story.getByRole('button', { name: 'האכזבה', pressed: true }).waitFor();
    await story.getByRole('button', { name: 'חוכמת ההמון' }).click();
    await learned.getByText(/שם היה מסיים הניחוש הממוצע/).waitFor();
    await story.getByRole('button', { name: 'הלב הישראלי' }).click();
    await learned.getByRole('heading', { level: 1, name: 'ישראל' }).waitFor();
    assert.notEqual(firstTold, 'ישראל');
    // A flag from the wall goes on the ball.
    const wall = learned.getByRole('region', { name: /מדינה אחר מדינה/ });
    assert.equal(await wall.getByRole('button').count(), 25);
    await wall.getByRole('button', { name: /בולגריה/ }).click();
    await learned.getByRole('heading', { level: 1, name: 'בולגריה' }).waitFor();
    // One person at a time: mine first, then whoever is chosen.
    const persons = learned.getByRole('region', { name: /מה הניחוש אומר עליכם/ });
    await persons.getByText('9 מתוך 10').waitFor();
    await persons.getByRole('button', { name: 'עדי' }).click();
    await persons.getByRole('button', { name: 'עדי', pressed: true }).waitFor();
    await persons.getByRole('heading', { name: /ראש בראש/ }).waitFor();
    await learned.getByRole('heading', { name: /המארחת והחמש הגדולות/ }).waitFor();
    await learned.getByText('מארחת', { exact: true }).waitFor();
    step('stats: what we learned one by one, a flag onto the ball, and one person at a time');

    // With reduced motion the ball is painted only on a change, and must not miss one: from
    // the champion's ball to a flag, pink on Matan's and white at the top of Poland's.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${base}/2026`);
    // A fresh page, so the flag's picture is still to come when it is asked for.
    await page.reload();
    await page.getByRole('heading', { level: 1, name: 'מתן' }).waitFor();
    await page.goto(`${base}/2026/stats`);
    await page.getByRole('heading', { level: 1, name: 'פולין' }).waitFor();
    await page.waitForFunction(
      () => {
        const h1 = document.querySelector('main h1')?.getBoundingClientRect();
        const ball = document.querySelectorAll('canvas')[1];
        const pen = ball?.getContext('2d');
        if (!h1 || !pen) return false;
        // An area, not a point: there is dark between the mirrors.
        const sharp = ball.width / innerWidth;
        const [x, y] = [(h1.x + h1.width / 2 - 50) * sharp, (h1.y - 300) * sharp];
        const { data } = pen.getImageData(x, y, 100, 80);
        let white = 0;
        for (let i = 0; i < data.length; i += 4) {
          const [r, g, b] = data.subarray(i, i + 3);
          if (Math.min(r, g, b) > 150 && Math.max(r, g, b) - Math.min(r, g, b) < 40) white++;
        }
        return white > (data.length / 4) * 0.5;
      },
      undefined,
      { timeout: 5000 },
    );
    await page.emulateMedia({ reducedMotion: null });
    step('the ball: with reduced motion too, it always shows what the page speaks of');

    await page.getByRole('combobox', { name: 'בחירת שנה' }).selectOption({ label: 'כל השנים' });
    await atHash(page, '#/history');
    await page.getByRole('link', { name: /2026/ }).first().waitFor();
    await page.getByRole('heading', { name: /טבלת כל הזמנים/ }).waitFor();
    await page.getByRole('heading', { name: /יריבויות/ }).waitFor();
    // Each number beside its own player: over three finals Ori finished above Matan twice, Matan
    // above Ori once, so the 2 belongs beside Ori and the 1 beside Matan.
    const fixture = page
      .getByRole('listitem')
      .filter({ hasText: 'אורי' })
      .filter({ hasText: 'מתן' });
    // The distance from a number to the box of a player's name: nearest edge to its centre.
    const near = async (name, number) => {
      const [who, count] = await Promise.all([
        fixture.getByText(name).first().boundingBox(),
        fixture.getByText(number, { exact: true }).boundingBox(),
      ]);
      if (!who || !count) return Infinity;
      const centre = count.x + count.width / 2;
      return Math.max(who.x - centre, 0, centre - (who.x + who.width));
    };
    assert.ok(
      (await near('אורי', '2')) < (await near('מתן', '2')) &&
        (await near('מתן', '1')) < (await near('אורי', '1')),
      'the rivalry score puts each number beside its player',
    );
    step('history: winners by year, the all-time table and the rivalries');
  };

  // Once 2027 is official: a year played on this device before then, with Noa.
  const moving = async (page) => {
    const bar = page.getByRole('banner');
    // Kept on this device by the site as it was before 1.0.0.
    const field = ['israel', 'italy', 'france'];
    const kept = {
      year: 2027,
      finalists: field,
      players: [
        { id: 'p1', name: { he: 'נועה', en: 'Noa' }, order: field },
        { id: 'p2', name: { he: 'אני', en: 'Me' }, order: ['france'] },
      ],
      semis: [],
      date: null,
      hostCountry: null,
      runningOrder: [],
      options: { season: true, joker: false },
    };
    await page.evaluate(
      (game) => localStorage.setItem('eurorank:game:2027', JSON.stringify(game)),
      kept,
    );
    await page.reload();
    await bar.getByRole('link', { name: 'הבית' }).click();
    const offer = page.getByRole('region', { name: 'ניחושים של 2027 שמורים במכשיר הזה' });
    await offer.getByLabel('מי מהם זה אתם?').selectOption({ label: 'אני' });
    await offer.getByRole('button', { name: 'העברה לקבוצה' }).click();
    await page.getByRole('heading', { name: 'הניחושים של 2027 עברו לקבוצה' }).waitFor();
    await page.getByRole('heading', { level: 2, name: 'הניחוש שלך בעבודה: 1 מתוך 3' }).waitFor();
    assert.ok(
      await page.evaluate(() => localStorage.getItem('eurorank:game:2027')),
      'the copy on the device stays until its person says',
    );
    await page.getByRole('button', { name: 'מחיקה מהמכשיר' }).click();
    await page.getByRole('heading', { name: 'הניחושים של 2027 עברו לקבוצה' }).waitFor({
      state: 'detached',
    });
    assert.equal(await page.evaluate(() => localStorage.getItem('eurorank:game:2027')), null);
    await page.getByRole('link', { name: 'לניחוש שלי' }).click();
    await page.getByRole('listitem').filter({ hasText: 'נועה' }).getByText('סיים').waitFor();
    step('move: a year from the device goes into the group, and its copy only on a yes');

    // Planning over a prediction made another way leaves it alone until it is saved.
    await page.getByRole('link', { name: 'ניחוש תוך כדי צפייה' }).click();
    await atHash(page, '#/2027/plan');
    await page.getByText(/הניחוש השמור שלך לא ישתנה/).waitFor();
    await bar.locator('a[aria-current="page"]', { hasText: 'הניחוש שלי' }).waitFor();
    await page.getByRole('button', { name: 'בעשירייה' }).click();
    await page.getByText('שיר 2 מתוך 3').waitFor();
    await page.getByRole('link', { name: 'לניחושים של כולם' }).click();
    await page.getByText('בעבודה: 1 מתוך 3').waitFor();
    await page.getByRole('link', { name: 'ניחוש תוך כדי צפייה' }).click();
    await page.getByText('שיר 2 מתוך 3').waitFor();
    await page.getByRole('button', { name: 'בתחתית' }).click();
    await page.getByRole('button', { name: 'באמצע' }).click();
    await page.getByRole('button', { name: 'שמירה כניחוש שלי' }).click();
    await page.getByRole('heading', { level: 1, name: /הניחושים של 2027/ }).waitFor();
    await page.getByText('מוכן', { exact: true }).waitFor();
    step('planning: built in drawers and saved in the group as my prediction');
  };

  // Once 2027 changed officially: what was predicted stays, and there is one more to place.
  const changed = async (page) => {
    const bar = page.getByRole('banner');
    await page.reload();
    await page.getByText('בעבודה: 3 מתוך 4').waitFor();
    assert.equal(await page.getByRole('link', { name: 'פרטי השנה' }).count(), 0);
    await pill(page, 'החברים').click();
    await inMenu(page, /הקבוצה$/).click();
    const people = page.getByRole('region', { name: 'בקבוצה' });
    await people
      .getByRole('listitem')
      .filter({ hasText: 'אורי' })
      .getByText(/עוד לא התחבר/)
      .waitFor();
    assert.equal(await people.getByRole('button', { name: /פעולות/ }).count(), 0);
    step('manage: an open year changed, predictions kept; who has still to join is marked');

    // The English pages call the archive's people by their English names.
    await page.goto(`${base}/2026`);
    await bar.getByRole('button', { name: /החשבון של/ }).click();
    await page.getByRole('button', { name: 'Switch to English' }).last().click();
    await page.getByRole('link', { name: /Matan/ }).first().waitFor();
    step('results: in English, with the English names the group keeps');
  };

  // ---------- A build without a server: this device's own finals ----------
  // ---------- Desktop, Hebrew ----------
  const { context: desk, page } = await open(
    { viewport: { width: 1280, height: 800 }, locale: 'he-IL', acceptDownloads: true },
    'desktop',
  );
  await page.goto(url);
  assert.equal(await page.evaluate(() => document.documentElement.dir), 'rtl');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.getByText(`v${version}`, { exact: true }).waitFor();
  const policy = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content');
  assert.match(policy ?? '', /default-src 'none'/, 'the page carries its CSP');
  await page.getByText('מי באמת מבין באירוויזיון?').waitFor();
  assert.equal(await page.getByRole('navigation').count(), 0, 'signed out, there are no screens');
  for (const hidden of ['/2026', '/history', '/2026/stats', '/mine', '/groups']) {
    await page.goto(`${base}${hidden}`);
    await page.getByRole('button', { name: 'התחברות עם Google' }).waitFor();
    assert.equal(await page.getByText('158').count(), 0, `${hidden}: nothing of the game shows`);
  }
  await page.goto(`${base}/`);
  // The O of the name is a picture: pulled at, it must not come off as one.
  const o = page.getByRole('main').getByRole('img', { name: 'Douze' }).locator('img');
  const at = await o.boundingBox();
  await page.evaluate(() => {
    window.dragged = 0;
    document.addEventListener('dragstart', () => window.dragged++);
  });
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x - 60, at.y + 40, { steps: 5 });
  await page.mouse.up();
  assert.equal(await page.evaluate(() => window.dragged), 0, 'the ball of the name stays put');
  step('opening: Hebrew, right to left, the version, the CSP, and one way in at every address');

  await page.getByRole('heading', { level: 1, name: 'Douze' }).waitFor();
  await page.getByRole('banner').getByRole('link', { name: /Douze/ }).waitFor();
  assert.equal(await page.title(), 'Douze');
  const card = await page.locator('meta[property="og:image"]').getAttribute('content');
  assert.match(card ?? '', /^https:\/\/.+\/brand\/card\.jpg$/, 'the page names its card');
  for (const file of [
    'favicon.svg',
    'apple-touch-icon.png',
    'manifest.webmanifest',
    'brand/card.jpg',
    'brand/icon-maskable-512.png',
    'brand/ball.svg',
  ]) {
    const response = await page.request.get(`${url}${file}`);
    assert.equal(response.status(), 200, `${file} is served`);
  }
  const ballDrawn = await page
    .getByRole('heading', { level: 1 })
    .locator('img')
    .evaluate((img) => img.complete && img.naturalWidth > 0);
  assert.ok(ballDrawn, 'the mirror ball of the wordmark loads');
  step('brand: the Douze wordmark in the bar and the title, the tab title, icons and card');

  // The archive's owner, on a screen of their own: the group is theirs from the first sign-in.
  const { context: past, page: archivePage } = await open(
    { viewport: { width: 1280, height: 800 }, locale: 'he-IL', acceptDownloads: true },
    'archive',
  );
  await archivePage.goto(url);
  await signIn(archivePage, ARCHIVE_OWNER, 'מתן');
  await pill(archivePage, 'החברים').waitFor();
  const archiveState = await past.storageState();
  await pill(archivePage, 'החברים').click();
  const archiveHref = await inMenu(archivePage, /הקבוצה$/).getAttribute('href');
  await archivePage.keyboard.press('Escape');
  const archiveGroup = archiveHref?.split('/').at(-1);
  // Two people on two pages: they never meet, so they run side by side.
  const beside = viewing(archivePage);
  // Its failure is reported where it is awaited, below.
  beside.catch(() => undefined);

  // Signing in: an account in no group is asked to open one, whatever the address.
  await signIn(page, 'matan@example.test', 'מתן לביא');
  await page.getByText('אתם עוד לא בקבוצה').waitFor();
  assert.equal(await page.getByRole('navigation').count(), 0, 'in no group, there are no screens');
  await page.getByLabel('שם הקבוצה').fill('החברים');
  await page.getByLabel('השם שלך בקבוצה').fill('מתן');
  await page.getByRole('button', { name: 'פתיחה' }).click();
  await page.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  const bar = page.getByRole('banner');
  await pill(page, 'החברים').waitFor();
  await bar.getByRole('link', { name: 'הניחוש שלי' }).click();
  await atHash(page, '#/mine');
  await page.getByText(/עוד אין שנה פתוחה/).waitFor();
  await bar.getByRole('link', { name: 'הבית' }).click();
  await page.getByRole('heading', { level: 2, name: 'השנה עוד לא נפתחה' }).waitFor();
  step('account: signed in, a first group opened, its name in the bar and the four screens');

  await account(page).click();
  const menu = page.locator('[popover]:popover-open');
  await menu.getByText('מנהל', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' }).catch(() => undefined);
  assert.equal(await menu.count(), 0, 'Escape closes the menu');
  await pill(page, 'החברים').click();
  await menu.getByRole('link', { name: 'קבוצה נוספת' }).click();
  await atHash(page, '#/groups');
  assert.equal(await menu.count(), 0, 'a choice closes the menu');
  await page.getByLabel('שם הקבוצה').fill('המשרד');
  await page.getByLabel('השם שלך בקבוצה').fill('מתן');
  await page.getByRole('button', { name: 'פתיחה' }).click();
  await pill(page, 'המשרד').click();
  await menu.getByRole('button', { name: 'החברים' }).click();
  await pill(page, 'החברים').waitFor();
  await page.reload();
  await pill(page, 'החברים').waitFor();
  step('account: the menu, a second group, and moving between them, kept after a reload');

  {
    await account(page).click();
    await menu.getByRole('link', { name: 'איך משחקים' }).click();
    await atHash(page, '#/how-to-play');
    await page.getByRole('heading', { level: 1, name: 'איך משחקים' }).waitFor();
    await page.getByRole('heading', { name: 'שיטת הניקוד' }).waitFor();
    const tie = page.getByText('חולקים את המקום');
    assert.equal(await tie.isVisible(), false, 'an answer waits for a tap');
    await page.getByText('מה קורה בתיקו?').click();
    await tie.waitFor();
    await page.getByRole('link', { name: 'לניחוש שלי' }).click();
    await atHash(page, '#/mine');
    await account(page).click();
    await menu.getByRole('link', { name: 'אודות' }).click();
    await atHash(page, '#/about');
    await page.getByRole('main').getByText(version, { exact: true }).waitFor();
    assert.equal(await page.getByRole('link', { name: 'פרטיות' }).count(), 1, 'once on a page');
    await page.getByRole('link', { name: 'פרטיות' }).click();
    const paper = page.getByRole('dialog', { name: 'פרטיות' });
    await paper.getByRole('button', { name: 'סגירה' }).click();
    await paper.waitFor({ state: 'detached' });
    step('how to play and about: from the menu, each at its own address');
  }

  // The site's admin is one account, named by the code its own menu shows.
  await page.goto(`${base}/admin`);
  await page.getByRole('heading', { level: 2, name: 'השנה עוד לא נפתחה' }).waitFor();
  await account(page).click();
  assert.equal(await menu.getByRole('link', { name: 'ניהול האתר' }).count(), 0);
  await menu.getByRole('link', { name: 'הגדרות' }).click();
  const code = (await page.getByText('קוד החשבון').locator('bdi').innerText()).trim();
  assert.match(code, /^[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}$/);
  api.nameAdmin(code);
  await page.goto(`${base}/admin`);
  await page.reload();
  await page.getByRole('heading', { level: 1, name: 'ניהול האתר' }).waitFor();
  await page.getByRole('link', { name: /אירוויזיון 2026.*הסתיימה/ }).waitFor();
  await page.goto(`${base}/`);
  step('admin: closed to everyone else, open to the account named by its code');

  // The site as a whole: its numbers, a message to everyone, and the brakes, in one marked place.
  await page.goto(`${base}/admin`);
  const numbers = page.getByRole('region', { name: 'האתר במספרים' });
  await numbers.getByText('קבוצות', { exact: true }).waitFor();
  if (process.env.SHOTS) {
    const { width, height } = page.viewportSize();
    for (const [w, h] of [
      [390, 844],
      [1280, 800],
    ]) {
      await page.setViewportSize({ width: w, height: h });
      await numbers.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${process.env.SHOTS}/numbers-${w}x${h}.png` });
    }
    await page.setViewportSize({ width, height });
  }
  await page.getByText('לא היו תקלות בשרת בשנה האחרונה.').waitFor();
  // The site fails on a device: the admin sees where, and never the error's own words.
  await page.getByText('לא היו תקלות אצל המשתמשים בשנה האחרונה.').waitFor();
  const reported = page.waitForResponse((r) => new URL(r.url()).pathname === '/errors');
  await page.evaluate((site) => {
    const error = new RangeError('private words');
    error.stack = `RangeError: private words\n    at a (${site}assets/index-x.js:12:34)`;
    window.dispatchEvent(new ErrorEvent('error', { error }));
  }, url);
  const answered = await reported;
  assert.equal(answered.status(), 204);
  assert.ok(!answered.request().postData().includes('private'));
  assert.equal(answered.request().headers().authorization, undefined);
  await page.reload();
  await page.getByText(`admin · RangeError · ${version} · 12:34`).waitFor();
  await page.getByLabel('בעברית').fill('הגמר הערב בעשר');
  await page.getByRole('button', { name: '3 ימים' }).click();
  await page.getByRole('button', { name: 'פרסום ההודעה' }).click();
  const word = page.getByRole('complementary', { name: 'הודעה מהאתר' });
  await word.getByText('הגמר הערב בעשר').waitFor();
  // Everyone reads it, signed in or not.
  const { context: outside, page: visitor } = await open({ locale: 'he-IL' }, 'visitor');
  await visitor.goto(`${base}/`);
  await visitor.getByText('הגמר הערב בעשר').waitFor();
  await outside.close();
  await page.getByRole('button', { name: 'הורדת ההודעה' }).click();
  await word.waitFor({ state: 'detached' });
  await page.getByText('פעולות מסוכנות').click();
  const stop = page.getByRole('switch', { name: /עצירת קבוצות חדשות/ });
  await stop.click();
  await page.locator('[role="switch"][aria-checked="true"]').waitFor();
  await stop.click();
  await page.locator('[role="switch"][aria-checked="true"]').waitFor({ state: 'detached' });
  assert.equal(await page.getByRole('button', { name: 'העברת הקבוצה' }).isDisabled(), true);
  await page.goto(`${base}/`);
  step('admin: numbers, a message everyone reads until it is taken down, and the brakes');

  // A dress rehearsal: the whole evening with a made-up group, and nothing of it kept or sent.
  const writes = [];
  const listen = (request) => {
    if (!['GET', 'OPTIONS'].includes(request.method())) writes.push(request.url());
  };
  const kept = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  await page.goto(`${base}/admin`);
  await page.getByRole('link', { name: /חזרה גנרלית/ }).click();
  const before = await kept();
  page.on('request', listen);
  await page.getByRole('slider', { name: 'כמה שחקנים' }).fill('5');
  await page.getByRole('button', { name: 'תיקו בראש' }).click();
  await page.getByRole('button', { name: 'מתחילים מהניחושים' }).click();
  await atHash(page, '#/');
  const out = bar.getByRole('link', { name: 'סיום החזרה הגנרלית' });
  await out.waitFor();
  const moment = page.getByRole('region', { name: 'חזרה גנרלית' });
  const moves = (name) => moment.getByRole('button', { name }).click();
  const turn = (name) => page.getByRole('heading', { level: 2, name }).waitFor();
  // A semi predicted, as anyone does it; the other one left out.
  await turn('הניחוש שלך עוד לא הוזן');
  await page.getByRole('link', { name: 'לניחוש שלי' }).click();
  await page.getByRole('button', { name: 'הזנת ניחוש' }).click();
  const tries = page.getByRole('dialog', { name: 'הניחוש שלי' });
  const flags = tries.getByRole('listitem').getByRole('button');
  for (let i = 0; i < 11; i++) await flags.nth(i).click();
  await tries.getByRole('button', { name: /שמירת/ }).click();
  await page.getByText('מוכן', { exact: true }).waitFor();
  await moves('סגירת הניחושים');
  await moves('הזנת התוצאות');
  // The final's countries are those that came out of the semis; planned as it is watched.
  await turn('הניחוש שלך עוד לא הוזן');
  await page.getByRole('link', { name: 'לניחוש שלי' }).click();
  await page.getByText('שיר 1 מתוך 25').waitFor();
  await page.getByRole('button', { name: 'בעשירייה' }).click();
  await page.getByText('שיר 2 מתוך 25').waitFor();
  await page.getByRole('link', { name: 'לניחושים של כולם' }).click();
  await page.getByText('בעבודה: 1 מתוך 25').waitFor();
  await page.getByRole('link', { name: 'חצי גמר 1', exact: true }).click();
  await page.getByRole('link', { name: 'לתוצאות' }).waitFor();
  await moves('סגירת הניחושים');
  await moves('הזנת התוצאה');
  // Again, right before the ceremony.
  await out.click();
  await page.getByRole('slider', { name: 'כמה שחקנים' }).fill('5');
  await page.getByRole('button', { name: 'תיקו בראש' }).click();
  await page.getByRole('button', { name: 'ישר לטקס החשיפה' }).click();
  await atHash(page, '#/');
  await page.getByRole('heading', { level: 2, name: 'התוצאות הגיעו' }).waitFor();
  await page.getByRole('link', { name: 'טקס החשיפה' }).click();
  await page.getByRole('heading', { level: 1, name: /חמישה שחקנים|5 שחקנים/ }).waitFor();
  const light = page.getByRole('button', { name: 'להחזיק, עד שהאור נדלק' });
  for (let i = 0; i < 30 && !(await light.isVisible()); i++)
    await page.locator('main button.stage-cta').click();
  await light.focus();
  await page.keyboard.down('Enter');
  // Two champions share the scene.
  await page.getByText(/^אליפות 20\d\d$/).waitFor();
  await page.keyboard.up('Enter');
  await page.getByRole('heading', { level: 1, name: / ו/ }).waitFor();
  await page.getByRole('button', { name: 'כולם לבמה' }).click();
  await page.getByRole('heading', { level: 1, name: 'כל הכבוד!' }).waitFor();
  // Level on the place, level on the stage.
  const tops = page.getByRole('main').getByRole('listitem').filter({ hasText: 'מקום 1' });
  const heights = await tops.evaluateAll((all) =>
    all.map((li) => li.querySelector('[class*=beam]')?.getBoundingClientRect().height),
  );
  assert.equal(heights.length, 2);
  assert.equal(heights[0], heights[1], 'two champions stand as high as each other');
  await page
    .getByRole('button', { name: 'לתוצאות' })
    .or(page.getByRole('link', { name: 'לתוצאות' }))
    .click();
  await bar.getByRole('link', { name: 'סטטיסטיקה' }).click();
  await out.waitFor();
  // Any other page is the real group's again, and so is home after it.
  await page.goto(`${base}/groups`);
  await out.waitFor({ state: 'detached' });
  await page.goto(`${base}/`);
  await page.getByRole('heading', { level: 2, name: 'השנה עוד לא נפתחה' }).waitFor();
  assert.equal(await out.count(), 0);
  assert.deepEqual(writes, [], 'a rehearsal sends nothing');
  assert.equal(await kept(), before, 'and keeps nothing');
  page.off('request', listen);
  step('admin: a rehearsal of a whole year, from the semis to a tie, with nothing kept or sent');

  // ---------- Groups, through the real Worker (tests/e2e/api.mjs) ----------
  await pill(page, 'החברים').click();
  await menu.getByRole('link', { name: 'ניהול הקבוצה' }).click();
  await page.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  const owner = page.getByRole('listitem').filter({ hasText: 'מתן' });
  await owner.getByText('מנהל', { exact: true }).waitFor();
  const invite = (await page.locator('p[dir="ltr"]').innerText()).trim();
  assert.match(
    invite,
    /#\/join\/[\w-]{22}\/[\w-]{43}$/,
    'the invitation carries its secret after #',
  );
  step('groups: a group is opened, with its owner and an invitation link');

  const { context: phoneA, page: adi } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'adi',
  );
  await adi.goto(invite);
  await adi.getByText('הוזמנתם לקבוצה "החברים"').waitFor();
  await signIn(adi, 'adi@example.test', 'עדי כהן');
  // No name waits for its person here, so the new one is asked at once.
  await adi.getByLabel('השם שלכם').fill('עדי');
  await adi.getByRole('button', { name: 'הצטרפות' }).click();
  await adi.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  assert.match(
    await adi.evaluate(() => location.hash),
    /^#\/group\/[\w-]{22}$/,
    'the secret left the address',
  );
  await adi.getByRole('listitem').filter({ hasText: 'עדי' }).getByText('שחקן').waitFor();
  await noOverflow(adi, 'group page on a phone');
  step('groups: a friend joins from the link on a phone, and the secret leaves the address');

  // The same person on another phone: signing in is enough, the group is theirs there too.
  const { context: phoneB, page: adi2 } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'adi2',
  );
  await adi2.goto(url);
  await signIn(adi2, 'adi@example.test', 'עדי כהן');
  await pill(adi2, 'החברים').waitFor();
  await adi2.getByRole('button', { name: 'החשבון של עדי' }).waitFor();
  // The invitation again, on that phone: already in, straight to the group.
  await adi2.goto(invite);
  await adi2.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  await phoneB.close();
  // Someone else with the link: a name already held is never offered.
  const { context: phoneD, page: dana } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'dana',
  );
  await dana.goto(invite);
  await signIn(dana, 'dana@example.test', 'דנה');
  await dana.getByRole('heading', { level: 1, name: 'מי אתם?' }).waitFor();
  await dana.getByLabel('השם שלכם').waitFor();
  assert.equal(await dana.getByRole('button', { name: /עדי|מתן/ }).count(), 0);
  step('groups: the same person on a second phone; names already held are never offered');

  // The official 2027: a draft first, which no group sees, then published to all of them.
  await beside;
  const choose = async (title, countries) => {
    const chooser = page.getByRole('dialog', { name: title });
    for (const country of countries)
      await chooser.getByRole('button', { name: country, exact: true }).click();
    await chooser.getByRole('button', { name: 'שמירה' }).click();
    await chooser.waitFor({ state: 'detached' });
  };
  const saveDraft = page.getByRole('button', { name: 'שמירת טיוטה' });
  const publish = page.getByRole('button', { name: /^פרסום ל-\d+ קבוצות$/ });
  await account(page).click();
  await menu.getByRole('link', { name: 'ניהול האתר' }).click();
  await page.getByRole('link', { name: /הכנת 2027/ }).click();
  await page.getByRole('heading', { level: 1, name: 'אירוויזיון 2027' }).waitFor();
  // First every country of the year; the semis and the final choose from them.
  const all2027 = ['ישראל', 'איטליה', 'צרפת', 'יוון', 'שוודיה', 'נורווגיה', 'מלטה', 'קפריסין'];
  assert.equal(await page.getByRole('button', { name: 'בחירה' }).count(), 1);
  await page.getByRole('button', { name: 'בחירה' }).click();
  await choose('מדינות השנה', [...all2027, 'פינלנד', 'דנמרק']);
  await page.getByRole('button', { name: 'בחירה' }).click();
  await choose('המדינות בגמר', ['ישראל', 'איטליה', 'צרפת']);
  await saveDraft.click();
  await page.getByText('בחרו את תאריך הגמר.').waitFor();
  await page.getByLabel(/תאריך הגמר/).fill('2099-05-16');
  await page.getByRole('switch', { name: /חצאי הגמר/ }).click();
  await page.getByRole('button', { name: 'בחירה' }).first().click();
  await choose('המדינות בחצי גמר 1', ['יוון', 'שוודיה', 'נורווגיה', 'מלטה', 'קפריסין']);
  await page.getByRole('button', { name: 'בחירה' }).click();
  await choose('המדינות בחצי גמר 2', ['פינלנד', 'דנמרק']);
  await saveDraft.click();
  const review = page.getByRole('region', { name: 'טיוטה שמורה' });
  await review.getByText('גמר נפתח לניחושים: 3 מדינות').waitFor();
  await review.getByText('10 מדינות משתתפות השנה').waitFor();
  await review.getByText('חצי גמר 1 נפתח לניחושים: 5 מדינות').waitFor();
  assert.ok(await saveDraft.isDisabled(), 'nothing more to save');
  await adi.goto(`${base}/`);
  await adi.getByRole('heading', { level: 2, name: 'השנה עוד לא נפתחה' }).waitFor();
  await publish.click();
  await page.getByRole('group', { name: 'חצי גמר 1' }).waitFor();
  await review.waitFor({ state: 'detached' });
  step('admin: 2027 kept as a draft no group sees, then published to every group at once');

  // The archive's group has it at once too, and moves in what waited on its device.
  await moving(archivePage);
  await page.getByRole('button', { name: 'עריכה' }).last().click();
  await choose('המדינות בגמר', ['שוודיה']);
  await publish.waitFor({ state: 'detached' });
  await saveDraft.click();
  await review.getByText('גמר: נוספו שוודיה.').waitFor();
  await publish.click();
  await review.waitFor({ state: 'detached' });
  const after = changed(archivePage).then(() => past.close());
  after.catch(() => undefined);

  // The group's own choices: its manager's, for this group alone.
  await bar.getByRole('link', { name: 'הבית' }).click();
  await page.getByText(/ימים לגמר 2027/).waitFor();
  await pill(page, 'החברים').click();
  await menu.getByRole('link', { name: 'ניהול הקבוצה' }).click();
  for (const name of [/ג'וקר/, /טבלת עונה/]) {
    const option = page.getByRole('switch', { name });
    const was = (await option.getAttribute('aria-checked')) === 'true';
    if (was) continue;
    await option.click();
    await page.getByRole('switch', { name, checked: true }).waitFor();
  }
  await bar.getByRole('link', { name: 'הבית' }).click();
  await page.getByRole('heading', { level: 2, name: 'הניחוש שלך עוד לא הוזן' }).waitFor();
  await page.getByRole('link', { name: 'לניחוש שלי' }).click();
  await page.getByRole('link', { name: 'לניחושים של כולם' }).click();
  await page.getByText(/פתוח לשינויים, גם במהלך השידור/).waitFor();
  await page.getByRole('button', { name: 'הזנת ניחוש' }).click();
  const mine = page.getByRole('dialog', { name: 'הניחוש שלי' });
  const final2027 = ['Israel', 'Sweden', 'Italy', 'France'];
  const place = async (dialog) => {
    for (const country of final2027) {
      await dialog.getByRole('combobox').fill(country);
      await dialog.getByRole('combobox').press('Enter');
    }
    await dialog.getByText('4 / 4 מדינות').waitFor();
  };
  await place(mine);
  await mine.getByRole('button', { name: "ג'וקר: שוודיה" }).click();
  await mine.getByRole('button', { name: /שמירת ניחוש/ }).click();
  await page.getByText('מוכן', { exact: true }).waitFor();
  // A semi, picked by tapping, before it closes.
  await page.getByRole('link', { name: 'חצי גמר 1', exact: true }).click();
  await page.getByRole('button', { name: 'הזנת ניחוש' }).click();
  const pick = page.getByRole('dialog', { name: 'הניחוש שלי' });
  const perfect = ['יוון', 'שוודיה', 'נורווגיה', 'מלטה'];
  for (const country of [...perfect, 'קפריסין'])
    await pick.getByRole('button', { name: country, exact: false }).first().click();
  await pick.getByText('4/4 עולות').waitFor();
  await pick.getByRole('button', { name: /שמירת/ }).click();
  await page.getByText('מוכן', { exact: true }).waitFor();
  step('group year: jokers and a season chosen by the manager, and both predictions saved');

  // With nothing predicted yet, her tab opens on the stage; everyone's page is one tap away.
  await adi.getByRole('link', { name: 'הניחוש שלי' }).click();
  await adi.getByText('שיר 1 מתוך 4').waitFor();
  await adi.getByRole('link', { name: 'לניחושים של כולם' }).click();
  await adi.getByRole('heading', { level: 1, name: /הניחושים של 2027/ }).waitFor();
  await adi.getByText('עוד לא הזנת ניחוש.').waitFor();
  await adi.getByText('הניחושים של כולם ייחשפו כשהשלב ייסגר.').waitFor();
  for (const p of [page, adi])
    assert.equal(await p.getByRole('button', { name: 'סגירת הניחושים עכשיו' }).count(), 0);
  assert.equal(await adi.getByRole('heading', { name: 'הניחושים של כולם' }).count(), 0);
  await noOverflow(adi, 'group year on a phone');
  // Planning with nothing saved yet: each step is in the group at once.
  await adi.getByRole('link', { name: 'ניחוש תוך כדי צפייה' }).click();
  await adi.getByText(/כל צעד נשמר כניחוש שלך/).waitFor();
  await adi.getByRole('button', { name: 'בעשירייה' }).click();
  await adi.getByText('שיר 2 מתוך 4').waitFor();
  await noOverflow(adi, 'planning on a phone');
  // The ball itself, pulled down with a finger into a drawer that has a song: where in it?
  const ball = await adi.locator('[class*="slot"][class*="pulls"]').boundingBox();
  const drawer = await adi.getByRole('button', { name: 'בעשירייה' }).boundingBox();
  await adi.mouse.move(ball.x + ball.width / 2, ball.y + ball.height / 2);
  await adi.mouse.down();
  await adi.mouse.move(ball.x + ball.width / 2, ball.y + ball.height, { steps: 4 });
  await adi.mouse.move(drawer.x + 80, drawer.y + 20, { steps: 4 });
  await adi.mouse.up();
  await adi.getByRole('button', { name: 'למקום 2 במגירה' }).waitFor();
  await adi.getByRole('button', { name: 'חזרה', exact: true }).click();
  await adi.getByText('שיר 2 מתוך 4').waitFor();
  // The admin says which song is on stage, and her phone moves to it when it asks next.
  await page.goto(`${base}/admin/2027`);
  const songs = page.getByRole('group', { name: 'השיר על הבמה' });
  await songs.getByRole('button', { name: /השיר הראשון עולה/ }).click();
  const third = songs.getByRole('listitem').nth(2);
  await third.getByRole('button').click();
  await songs.getByText(/שיר 3 מתוך 4/).waitFor();
  const singing = (await third.getByRole('button').innerText()).replace(/\d+/, '').trim();
  await adi.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await adi.getByRole('heading', { level: 1, name: singing }).waitFor();
  await adi.getByText(/עכשיו על הבמה/).waitFor();
  await songs.getByRole('button', { name: 'השירים נגמרו' }).click();
  await songs.getByRole('button', { name: /השיר הראשון עולה/ }).waitFor();
  await adi.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await adi.getByRole('heading', { level: 1, name: singing }).waitFor({ state: 'detached' });
  step('planning: the phone moves to the song the admin puts on stage');
  await adi.getByRole('link', { name: 'לניחושים של כולם' }).click();
  await adi.getByText('בעבודה: 1 מתוך 4').waitFor();
  await adi.getByRole('button', { name: 'עריכת הניחוש' }).click();
  const hers = adi.getByRole('dialog', { name: 'הניחוש שלי' });
  // Whichever country her plan placed first, one more goes in after it.
  const placed = await hers.getByRole('button', { name: /ישראל/ }).count();
  await hers.getByRole('combobox').fill(placed ? 'Italy' : 'Israel');
  await hers.getByRole('combobox').press('Enter');
  await hers.getByRole('button', { name: /שמירת ניחוש/ }).click();
  await adi.getByText('בעבודה: 2 מתוך 4').waitFor();
  step("group year: a player sees who is done, not what they predicted, and can't close it");

  // The night: the admin closes the final, and every group's predictions open.
  await after;
  await page.goto(`${base}/admin/2027`);
  const night = page.getByRole('group', { name: 'גמר', exact: true });
  const semi = page.getByRole('group', { name: 'חצי גמר 1' });
  await night.getByRole('button', { name: 'סגירת הניחושים עכשיו' }).click();
  await night.getByText(/הניחושים נסגרו ביום/).waitFor();
  await adi.reload();
  await adi.getByRole('heading', { name: 'הניחושים של כולם' }).waitFor();
  assert.equal(await adi.getByText('עוד לא הזנת ניחוש.').count(), 0, 'closed, it is too late');
  assert.equal(await adi.getByRole('heading', { name: 'מי סיים' }).count(), 0);
  await adi.getByText('הטבלה תופיע כשהתוצאה הרשמית תוזן.').waitFor();
  assert.equal(await adi.getByRole('button', { name: 'הזנת ניחוש' }).count(), 0);
  await night.getByRole('button', { name: 'הזנת התוצאה הרשמית' }).click();
  const official = page.getByRole('dialog', { name: 'התוצאה הרשמית' });
  await place(official);
  await official.getByRole('button', { name: 'שמירת התוצאה' }).click();
  await night.getByText('התוצאה הוזנה.').waitFor();
  // Correcting it is in one marked place, closed until asked for.
  assert.equal(await page.getByRole('button', { name: 'תיקון התוצאה' }).isVisible(), false);
  await page.getByText('פעולות מסוכנות').click();
  await page.getByRole('button', { name: 'תיקון התוצאה' }).waitFor();
  // With the final's result in, the year is over: no form of its details any more.
  await page.getByText('השנה הסתיימה: אי אפשר לשנות יותר את הפרטים שלה.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'שמירת טיוטה' }).count(), 0);
  await adi.reload();
  // The group's page keeps the end too, until its ceremony is watched or skipped.
  await adi.getByRole('main').getByRole('link', { name: 'טקס החשיפה' }).waitFor();
  assert.equal(await adi.getByRole('link', { name: 'לתוצאות' }).count(), 0);
  await adi.goto(`${base}/2027`);
  await adi.getByRole('button', { name: 'ישר לתוצאות' }).click();
  await adi.getByRole('table', { name: 'מה ניחשנו, ומה קרה' }).waitFor();
  await adi.goBack();
  await adi.getByRole('link', { name: 'לתוצאות' }).waitFor();
  // The semi: closed, its qualifiers entered, and the season adds it up.
  await semi.getByRole('button', { name: 'סגירת הניחושים עכשיו' }).click();
  await semi.getByText(/הניחושים נסגרו ביום/).waitFor();
  for (const country of perfect)
    await semi.getByRole('button', { name: country, exact: true }).click();
  await semi.getByText('4/4', { exact: true }).waitFor();
  await semi.getByRole('button', { name: 'שמירה', exact: true }).click();
  await semi.getByRole('button', { name: 'עריכה' }).waitFor();
  step('admin: a stage closed and its result entered once, and every group has its table');
  await page.goto(`${base}/2027/season`);
  await page.getByRole('button', { name: 'ישר לתוצאות' }).click();
  await page.getByRole('heading', { level: 1, name: 'מתן' }).waitFor();
  await page.goto(`${base}/2027/season`);
  await page.getByRole('table').getByRole('row', { name: /מתן/ }).getByText('+5').waitFor();
  await page.goto(`${base}/2027`);
  await page.getByRole('main').getByRole('link', { name: /מתן/ }).click();
  const joker = page.getByRole('dialog', { name: 'מתן' });
  await joker.getByText('הניקוד, מדינה אחר מדינה').click();
  await joker.getByText('×2').waitFor();
  step('group year: a perfect semi, the season that adds it up, and a joker counted twice');
  await page.goto(`${base}/mine`);
  await page.getByRole('heading', { level: 1, name: /הניחושים של 2027/ }).waitFor();
  // And the screens everyone looks at show it, for each of them.
  for (const p of [page, adi]) {
    await p.goto(`${base}/`);
    await p.getByRole('region', { name: 'הפודיום של הקבוצה' }).getByText('מתן').first().waitFor();
    await p.goto(`${base}/2027`);
    await p.getByRole('table', { name: 'מה ניחשנו, ומה קרה' }).waitFor();
    await p.goBack();
    await p.goBack();
  }
  for (const p of [page, adi]) {
    await p.getByRole('link', { name: 'חזרה לקבוצה' }).click();
    await p.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  }
  step("group year: everyone's predictions and the table, on every screen, for each of them");

  // The semis are known months before the final: 2028 opens with them alone, and they lead.
  await page.goto(`${base}/admin/2028`);
  await page.getByLabel(/תאריך הגמר/).fill('2099-05-16');
  await page.getByRole('button', { name: 'בחירה' }).click();
  await choose('מדינות השנה', ['ישראל', 'איטליה', 'צרפת', 'יוון', 'שוודיה']);
  await page.getByRole('switch', { name: /חצאי הגמר/ }).click();
  const finalists = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: /המדינות בגמר/ }) });
  await finalists.getByText(/ייוודעו אחרי חצאי הגמר/).waitFor();
  await page.getByRole('button', { name: 'בחירה' }).first().click();
  await choose('המדינות בחצי גמר 1', ['ישראל', 'איטליה']);
  await page.getByRole('button', { name: 'בחירה' }).click();
  await choose('המדינות בחצי גמר 2', ['צרפת', 'יוון']);
  await finalists.getByText('עולות ישר לגמר: שוודיה.').waitFor();
  assert.equal(
    await finalists.getByRole('button').count(),
    0,
    'nothing to choose before the semis',
  );
  await saveDraft.click();
  await publish.click();
  await page.getByRole('group', { name: 'חצי גמר 1' }).waitFor();
  await adi.goto(`${base}/`);
  await adi.getByRole('heading', { level: 2, name: 'הניחוש שלך עוד לא הוזן' }).waitFor();
  await adi.getByText('אירוויזיון 2028 · חצי גמר 1').waitFor();
  // Both semis over, the final fills in by itself: whoever qualified, and whoever went straight.
  for (const [n, country] of [
    [1, 'ישראל'],
    [2, 'יוון'],
  ]) {
    const one = page.getByRole('group', { name: `חצי גמר ${n}` });
    await one.getByRole('button', { name: 'סגירת הניחושים עכשיו' }).click();
    await one.getByRole('button', { name: country, exact: true }).click();
    await one.getByRole('button', { name: 'שמירה', exact: true }).click();
    await one.getByText('התוצאה הוזנה.').waitFor();
  }
  await finalists.getByText('(3)').waitFor();
  assert.deepEqual((await finalists.getByRole('listitem').allInnerTexts()).sort(), [
    'יוון',
    'ישראל',
    'שוודיה',
  ]);
  await saveDraft.click();
  await review.getByText('גמר נפתח לניחושים: 3 מדינות').waitFor();
  await publish.click();
  await page.getByRole('group', { name: 'גמר', exact: true }).waitFor();
  step('admin: the final waits for the semis, and fills in from their results');
  // Another year, of a final alone.
  await page.goto(`${base}/admin/2029`);
  await page.getByLabel(/תאריך הגמר/).fill('2099-05-16');
  await page.getByRole('button', { name: 'בחירה' }).click();
  await choose('מדינות השנה', ['ישראל', 'איטליה', 'צרפת']);
  await page.getByRole('button', { name: 'בחירה' }).click();
  await choose('המדינות בגמר', ['ישראל', 'איטליה', 'צרפת']);
  await saveDraft.click();
  await publish.click();
  await page.getByRole('group', { name: 'גמר', exact: true }).waitFor();
  // Nobody predicted it yet, so it can still be taken back; 2027, which they did, cannot.
  await page.getByText('פעולות מסוכנות').click();
  await page.getByRole('button', { name: 'ביטול הפרסום של השנה' }).click();
  await atHash(page, '#/admin');
  await page.getByRole('button', { name: 'הצגת היומן' }).click();
  await page.getByRole('listitem').filter({ hasText: 'הוסרה 2029' }).waitFor();
  await page.getByRole('listitem').filter({ hasText: 'הוזנה תוצאה: גמר 2027' }).waitFor();
  await adi.reload();
  await adi.getByRole('region', { name: 'הפודיום של הקבוצה' }).waitFor();
  step('admin: a year opened with the final alone, taken back in time, and all of it in the log');

  // The admin's screens on a phone, in both languages.
  const adminState = await desk.storageState();
  await Promise.all(
    ['he', 'en'].map(async (language) => {
      const { context, page: phone } = await open(
        { ...devices['iPhone 13'], storageState: adminState },
        `admin phone ${language}`,
      );
      await phone.addInitScript(
        (l) => localStorage.setItem('eurorank:language', JSON.stringify(l)),
        language,
      );
      for (const screen of ['/admin', '/admin/2027', '/admin/2028', '/admin/rehearsal']) {
        await phone.goto(`${base}${screen}`);
        await phone.getByRole('heading', { level: 1 }).waitFor();
        await noOverflow(phone, `${language} ${screen}`);
        await accessible(phone, `${language} ${screen}`);
      }
      await context.close();
    }),
  );
  step('admin: every screen fits a phone, in both languages');

  await pill(page, 'החברים').click();
  await menu.getByRole('link', { name: 'ניהול הקבוצה' }).click();
  const adiRow = page.getByRole('listitem').filter({ hasText: 'עדי' });
  await adiRow.getByRole('button', { name: 'פעולות: עדי' }).click();
  await page
    .getByRole('dialog', { name: 'עדי' })
    .getByRole('button', { name: 'מינוי למנהל' })
    .click();
  await adiRow.getByText('מנהל', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'הצגת היומן' }).click();
  await page
    .getByRole('listitem')
    .filter({ hasText: /עדי.*הצטרף/ })
    .waitFor();
  step('groups: the owner names an admin, and the log shows who joined');

  await page.getByRole('button', { name: 'קישור חדש' }).click();
  await page.waitForFunction(
    (old) => {
      const shown = document.querySelector('p[dir="ltr"]')?.textContent?.trim();
      return !!shown && shown !== old;
    },
    invite,
    { timeout: 5000 },
  );
  const { context: phoneC, page: late } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'late',
    { refusals: true },
  );
  await late.goto(invite);
  await late.getByText('הקישור לא תקף').waitFor();
  await phoneC.close();
  step('groups: a renewed link replaces the old one, which stops working');

  // The prediction left behind waits with its name for whoever's it is.
  await pill(adi, 'החברים').click();
  await inMenu(adi, /הקבוצה$/).click();
  await adi.getByRole('button', { name: 'יציאה מהקבוצה' }).click();
  await adi.getByText('אתם עוד לא בקבוצה').waitFor();
  await phoneA.close();
  await dana.goto((await page.locator('p[dir="ltr"]').innerText()).trim());
  await dana.getByRole('button', { name: 'אני חדש כאן' }).waitFor();
  await dana.getByRole('button', { name: /עדי.*ניחושים מ-2027/ }).click();
  await dana.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  await dana.getByRole('button', { name: 'החשבון של עדי' }).waitFor();
  await phoneD.close();
  step('groups: a player leaves; their name waits, and is taken back with one tap');

  await page.reload();
  // The name is a manager's to change; deleting is folded away and marked.
  await page.getByRole('button', { name: 'שינוי שם הקבוצה' }).click();
  await page.getByLabel('שם הקבוצה').fill('המשרד החדש');
  await page.getByRole('button', { name: 'שמירת השם' }).click();
  await page.getByRole('heading', { level: 1, name: 'המשרד החדש' }).waitFor();
  await page.getByRole('button', { name: 'שינוי שם הקבוצה' }).click();
  await page.getByLabel('שם הקבוצה').fill('החברים');
  await page.getByRole('button', { name: 'שמירת השם' }).click();
  await page.getByRole('heading', { level: 1, name: 'החברים', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'מחיקת הקבוצה' }).count(), 0);
  step('groups: a manager renames the group');
  await page.getByText('פעולות מסוכנות').click();
  await settled(page);
  // However late the list of groups comes, nothing asks for the deleted one: that is refused.
  api.slowDown('/me', 500);
  await page.getByRole('button', { name: 'מחיקת הקבוצה' }).click();
  const sure = page.getByRole('alertdialog', { name: 'מחיקת הקבוצה' });
  const go = sure.getByRole('button', { name: 'מחיקת הקבוצה' });
  await go.waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'ביטול');
  assert.ok(await go.isDisabled(), 'the name is typed first');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ask.png` });
  // With the word in it, it is agreed to as every question here is (`open`).
  await sure.getByLabel('כדי לאשר').fill('החברים');
  await pill(page, 'המשרד').waitFor();
  api.slowDown();
  await account(page).click();
  await menu.getByRole('link', { name: 'הגדרות' }).click();
  await page.getByText('פעולות מסוכנות').click();
  await page.getByRole('button', { name: 'מחיקת החשבון שלי' }).click();
  const asking = page.getByRole('dialog', { name: 'מחיקת החשבון שלי' });
  const remove = asking.getByRole('button', { name: 'מחיקת החשבון שלי' });
  const focused = await page.evaluate(() => document.activeElement?.textContent);
  assert.equal(focused, 'ביטול', 'the safe button has the focus');
  await asking.getByLabel('כדי לאשר').fill('מחי');
  assert.ok(await remove.isDisabled(), 'not before the whole word');
  await asking.getByLabel('כדי לאשר').fill(' מחיקה ');
  await settled(page);
  // Without a server nothing is deleted, and the window says so.
  await page.route('**/me', (route) =>
    route.request().method() === 'DELETE' ? route.abort() : route.fallback(),
  );
  const logged = page.waitForEvent('console', (m) => /ERR_FAILED/.test(m.text()));
  await remove.click();
  await asking.getByRole('alert').filter({ hasText: 'שום דבר לא נמחק' }).waitFor();
  await logged;
  assert.match(problems.pop() ?? '', /ERR_FAILED/, 'the browser logs the failure made here');
  await page.unroute('**/me');
  await remove.click();
  await page.getByText('החשבון נמחק').waitFor();
  await page.getByRole('button', { name: 'התחברות עם Google' }).waitFor();
  assert.equal(
    await page.evaluate(() => localStorage.getItem('eurorank:session')),
    null,
    'the session is gone from the device',
  );
  step('groups: the group is deleted, then the account by typing the word, and the site closes');

  // The privacy page the owner's sites share, each language to its half.
  const footer = page.getByRole('contentinfo');
  const linked = (name) => footer.getByRole('link', { name }).getAttribute('href');
  assert.equal(await linked('פרטיות'), PRIVACY);
  assert.equal(await page.getByRole('link', { name: 'פרטיות' }).count(), 1, 'once on a page');
  const here = page.url();
  await footer.getByRole('link', { name: 'פרטיות' }).click();
  const paper = page.getByRole('dialog', { name: 'פרטיות' });
  await paper.frameLocator('iframe').getByRole('heading', { name: 'The shared page' }).waitFor();
  assert.equal(page.url(), here, 'the site stays under the window');
  await paper.getByRole('button', { name: 'סגירה' }).click();
  await paper.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Switch to English' }).click();
  assert.equal(await linked('Privacy'), `${PRIVACY}#en`);
  step('privacy: the footer opens the shared page in a window');

  // Open to everyone: a link to it explains the game to whoever has not signed in.
  await page.goto(`${base}/how-to-play`);
  await page.getByRole('heading', { level: 1, name: 'How to play' }).waitFor();
  assert.equal(await page.getByRole('link', { name: 'My prediction' }).count(), 0);
  await page.goto(`${base}/about`);
  await page.getByRole('main').getByText(version, { exact: true }).waitFor();
  step('how to play and about: open to whoever is signed out, in English');

  assert.equal(await page.evaluate(() => document.documentElement.dir), 'ltr');
  await page.reload();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
  step('desktop: English, left to right, remembered after a reload');
  await desk.close();

  // A screen that throws says so and leads home; the site, its bar and the server go on.
  const { context: fallen, page: broken } = await open({ locale: 'he-IL' }, 'crash', {
    expected: /e2e crash/,
  });
  await broken.goto(url);
  await broken.getByRole('button', { name: 'התחברות עם Google' }).waitFor();
  await broken.evaluate(() => {
    // The guide draws its list of questions, and drawing it now throws.
    const { map } = Array.prototype;
    window.mend = () => (Array.prototype.map = map);
    Array.prototype.map = function (...args) {
      if (this[0]?.[0] === 'מה זה ג׳וקר?') throw new TypeError('e2e crash');
      return map.apply(this, args);
    };
  });
  const told = broken.waitForRequest((r) => new URL(r.url()).pathname === '/errors');
  await broken.evaluate(() => (location.hash = '#/how-to-play'));
  await broken.getByRole('alert').getByRole('heading', { name: 'משהו השתבש' }).waitFor();
  assert.match((await told).postData() ?? '', /"screen":"guide","kind":"TypeError"/);
  await accessible(broken, 'a screen that fell');
  await broken.getByRole('banner').getByRole('link', { name: /Douze/ }).waitFor();
  await broken.getByRole('button', { name: 'לדף הראשי' }).click();
  await broken.getByRole('button', { name: 'התחברות עם Google' }).waitFor();
  await broken.evaluate(() => window.mend());
  await broken.evaluate(() => (location.hash = '#/how-to-play'));
  await broken.getByRole('heading', { level: 1, name: 'איך משחקים' }).waitFor();
  await fallen.close();
  step('a screen that throws says so, tells the server, and the way home works');

  // ---------- Phone, every screen, both languages ----------
  const screens = [
    '/',
    '/2026',
    '/2026/stats',
    '/2026/semi-1',
    '/2026/season',
    '/2026/reveal',
    '/2026/plan',
    '/2025/semi-2',
    '/mine',
    '/groups',
    '/history',
    '/how-to-play',
    '/about',
    '/settings',
    `/group/${archiveGroup}`,
    `/group/${archiveGroup}/2026`,
    `/group/${archiveGroup}/2027`,
    `/2026/player/${matanId}`,
  ];
  // One sign-in for every phone below: each opens with the state it left on the device.
  const { context: first, page: noa } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'noa',
  );
  await noa.goto(url);
  await noOverflow(noa, 'the opening page on a phone');
  await accessible(noa, 'the opening page');
  await signIn(noa, 'noa@example.test', 'נועה');
  await noa.getByLabel('שם הקבוצה').fill('קבוצה עם שם ארוך במיוחד');
  await noa.getByLabel('השם שלך בקבוצה').fill('נועה');
  await noa.getByRole('button', { name: 'פתיחה' }).click();
  await noa.getByRole('link', { name: 'הניחוש שלי' }).waitFor();
  const storageState = await first.storageState();
  await first.close();
  // Someone on their own gives only their name, and goes straight to predicting.
  const { context: solo, page: gal } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'gal',
  );
  await gal.goto(url);
  await signIn(gal, 'gal@example.test', 'גל');
  await gal.getByRole('button', { name: 'לבד' }).click();
  assert.equal(await gal.getByLabel('שם הקבוצה').count(), 0);
  await gal.getByLabel('השם שלך').fill('גל');
  await noOverflow(gal, 'opening a game alone on a phone');
  await gal.getByRole('button', { name: 'מתחילים לנחש' }).click();
  await atHash(gal, '#/mine');
  await pill(gal, 'הניחושים של גל').waitFor();
  await solo.close();
  step('groups: someone on their own is a group of one, and predicts at once');
  // They only look, so they run side by side.
  const walk = async (locale) => {
    const { context, page: phone } = await open(
      { ...devices['iPhone 13'], locale, storageState: archiveState },
      `phone ${locale}`,
    );
    for (const screen of screens) {
      await phone.goto(`${base}${screen}`);
      await phone
        .getByRole('heading', { level: screen.includes('player/') ? 2 : 1 })
        .first()
        .waitFor();
      await noOverflow(phone, `${locale} ${screen}`);
      await accessible(phone, `${locale} ${screen}`);
    }
    step(`phone ${locale}: every screen fits the width, and passes axe`);
    await context.close();
  };

  // The bar is fixed, so it never makes the page scroll: what does not fit in it is cut.
  const squeeze = async (locale, width) => {
    const { context, page: small } = await open(
      { viewport: { width, height: 700 }, isMobile: true, hasTouch: true, locale, storageState },
      `small ${locale} ${width}`,
    );
    await small.goto(`${base}/2026`);
    await small.getByRole('banner').getByRole('navigation').waitFor();
    const cut = await small.evaluate(() => {
      const bar = document.querySelector('header > div');
      return bar ? bar.scrollWidth - bar.clientWidth : -1;
    });
    assert.ok(cut === 0, `${locale} ${width}px: the bar is ${cut}px wider than the screen`);
    // Nothing in the bar may cover anything else: the name, the group, each tab, the person.
    const overlap = await small.evaluate(() => {
      const parts = [...document.querySelectorAll('header a, header button')].filter(
        (el) => el.getBoundingClientRect().width > 0,
      );
      const boxes = parts.map((el) => el.getBoundingClientRect());
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const [a, b] = [boxes[i], boxes[j]];
          if (
            a &&
            b &&
            a.left < b.right - 1 &&
            b.left < a.right - 1 &&
            a.top < b.bottom - 1 &&
            b.top < a.bottom - 1
          )
            return true;
        }
      return false;
    });
    assert.ok(!overlap, `${locale} ${width}px: parts of the bar cover each other`);
    // The tabs stand at the foot of the screen, each with its word whole.
    const tabs = await small.evaluate(() =>
      [...document.querySelectorAll('header nav a')].map((a) => ({
        bottom: Math.round(a.getBoundingClientRect().bottom),
        cut: a.scrollWidth > a.clientWidth,
      })),
    );
    assert.equal(tabs.length, 4);
    for (const tab of tabs)
      assert.deepEqual(tab, { bottom: 700, cut: false }, `${locale} ${width}px: a tab`);
    await small.getByRole('button', { name: /החשבון של|account/ }).click();
    await small.getByRole('button', { name: /English|עברית/ }).click({ trial: true });
    await context.close();
  };
  await Promise.all([
    ...['he-IL', 'en-US'].map(walk),
    ...['he-IL', 'en-US'].flatMap((l) => [320, 360].map((w) => squeeze(l, w))),
  ]);
  step('small phones (320 and 360 px): the bar and the tabs fit, the menu can be reached');

  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
  await api.close();
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('all good');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
