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
import { chromium, devices } from 'playwright';
import { build, preview } from 'vite';
import { ARCHIVE_OWNER, startApi } from './api.mjs';

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url)));
const { version } = await read('../../package.json');

async function main() {
  // The site as built for the browser test: the same production build, with the local
  // server's address (.env.e2e), into its own folder.
  // The other build has no server's address, whatever this machine's settings say.
  await Promise.all([
    build({ mode: 'e2e', logLevel: 'warn', build: { outDir: 'dist-e2e' } }),
    build({ mode: 'no-server', logLevel: 'warn', build: { outDir: 'dist-local' } }),
  ]);
  const api = await startApi();
  const server = await preview({
    build: { outDir: 'dist-e2e' },
    preview: { port: 0 },
    logLevel: 'silent',
  });
  const local = await preview({
    build: { outDir: 'dist-local' },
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
  const open = async (options, tag, { refusals = false } = {}) => {
    const context = await browser.newContext(options);
    // A broken step fails in seconds, not after Playwright's half-minute wait.
    context.setDefaultTimeout(15_000);
    // Requests are watched, not intercepted: interception would answer the browser's CORS
    // preflight itself and hide a server that refuses it. The policy blocks other hosts.
    context.on('request', (request) => {
      if (new URL(request.url()).hostname !== 'localhost')
        problems.push(`${tag}: request to another host ${request.url()}`);
    });
    await context.exposeFunction('__cspViolation', (what) =>
      problems.push(`${tag}: blocked by the CSP: ${what}`),
    );
    await context.addInitScript(() =>
      document.addEventListener('securitypolicyviolation', (e) =>
        window.__cspViolation(`${e.violatedDirective} ${e.blockedURI}`),
      ),
    );
    const page = await context.newPage();
    page.on('pageerror', (error) => problems.push(`${tag}: ${error.message}`));
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      if (refusals && /status of 4\d\d/.test(m.text())) return;
      problems.push(`${tag}: console ${m.text()}`);
    });
    return { context, page };
  };
  const noOverflow = async (page, where) => {
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(extra <= 0, `${where}: the page is ${extra}px wider than the screen`);
  };

  // Signing in as someone: the Worker's real flow, with the browser test's own Google.
  const signIn = async (page, email, name) => {
    api.signInAs(email, name);
    const button = page.getByRole('button', { name: /Google/ });
    await button.click();
    await button.waitFor({ state: 'detached' });
  };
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
    const last = page.getByRole('region', { name: 'הטבלה · 2026' });
    for (const [name, points] of [
      ['מתן', '158'],
      ['עדי', '145'],
      ['אורי', '139'],
    ])
      await last.getByRole('listitem').filter({ hasText: name }).getByText(points).waitFor();
    await page.getByRole('heading', { level: 1, name: 'השנה עוד לא נפתחה' }).waitFor();
    step("home: what waits for me, and the group's last table");

    await page.goto(`${base}/2026`);
    const board = page.getByRole('region', { name: /טבלת מובילים/ });
    await board.getByText('158', { exact: true }).waitFor();
    assert.equal(await board.getByRole('listitem').count(), 3);
    // Playwright counts a transparent element as visible: check that the rows really land.
    await page.waitForFunction(
      () => {
        const rows = [...document.querySelectorAll('ol > li.land')];
        return rows.length === 3 && rows.every((r) => getComputedStyle(r).opacity === '1');
      },
      null,
      { timeout: 5000 },
    );
    await board.getByText('158', { exact: true }).waitFor();
    await board.getByText('אלוף!').waitFor();
    await board.getByText('כמעט!').waitFor();
    await board.getByText('3 בול').waitFor();
    await board.getByRole('link', { name: /מתן/ }).click();
    await page.waitForFunction(() => /^#\/2026\/player\/[\w-]{22}$/.test(location.hash));
    matanId = await page.evaluate(() => location.hash.split('/').at(-1));
    const breakdown = page.getByRole('dialog', { name: 'מתן' });
    await breakdown.getByText('158 נק׳').waitFor();
    assert.equal(await breakdown.getByRole('row').count(), 26, 'a row per country and a header');
    await page.keyboard.press('Escape');
    await atHash(page, '#/2026');
    step('results: the 2026 table lands, with its stickers, and a breakdown with its own address');

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: /שיתוף הטבלה/ }).click();
    assert.equal((await download).suggestedFilename(), 'eurorank-2026.png');
    step('results: the table as an image');

    await page.getByRole('link', { name: /טקס חשיפה/ }).click();
    await atHash(page, '#/2026/reveal');
    await page.getByRole('button', { name: 'חשיפת מקום 3' }).click();
    await page.getByRole('listitem').filter({ hasText: 'אורי' }).getByText('139').waitFor();
    await page.getByRole('button', { name: 'חשיפת מקום 2' }).click();
    await page.getByRole('button', { name: 'ובמקום הראשון...' }).click();
    await page.getByText('Douze points!').waitFor();
    await page.getByRole('listitem').filter({ hasText: 'מתן' }).getByText('158').waitFor();
    step('reveal: the table told from the last place to the first, tap by tap');

    await page.goto(`${base}/2026/semi-1`);
    await page.getByRole('link', { name: 'חצי גמר 1', exact: true }).waitFor();
    await page.getByRole('listitem').filter({ hasText: 'אורי' }).getByText('18').first().waitFor();
    assert.equal(await page.getByRole('button', { name: /הבחירה/ }).count(), 0);
    assert.equal(await page.getByRole('link', { name: 'העונה', exact: true }).count(), 0);
    step('semis: the picks and the table, read only in a group');

    // The earlier years are in the archive and have addresses of their own.
    await page.goto(`${base}/2024/semi-1`);
    await atHash(page, '#/2024/semi-1');
    await page.getByRole('listitem').filter({ hasText: 'מתן' }).getByText('19').first().waitFor();
    await page.goto(`${base}/2025/semi-1`);
    await atHash(page, '#/2025/semi-1');
    assert.equal(
      (await page
        .getByRole('listitem')
        .filter({ hasText: /אורי|מתן/ })
        .count()) >= 2,
      true,
    );
    step('earlier years: 2024 and 2025 open at their own addresses, with their semi tables');

    // Results are read only: a manager of the group enters them.
    await page.goto(`${base}/2026`);
    await page.getByRole('heading', { name: 'תוצאות רשמיות' }).waitFor();
    for (const name of [/מצב לייב/, 'עריכה', /איפוס תוצאות/, /להזנת התוצאות/])
      assert.equal(await page.getByRole('button', { name }).count(), 0, `no ${name} button`);
    await page.goto(`${base}/2026/results`);
    await atHash(page, '#/2026');
    step('results: read only, no live mode and no editing');

    await page.goto(`${base}/2026/stats`);
    await page.getByRole('heading', { name: 'חוכמת ההמון' }).waitFor();
    await page.getByRole('heading', { name: /מדינה אחר מדינה/ }).waitFor();
    await page.getByRole('heading', { name: /ראש בראש/ }).waitFor();
    await page.getByRole('heading', { name: /מה החיזוי אומר עליכם/ }).waitFor();
    await page.getByText('9 מתוך 10').waitFor();
    await page.getByRole('heading', { name: /הלב הישראלי/ }).waitFor();
    await page.getByRole('heading', { name: /המארחת והחמש הגדולות/ }).waitFor();
    await page.getByText('מארחת', { exact: true }).waitFor();
    step('stats: what we learned, each of us, the group, country by country, head to head');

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

    // A year played on this device, before the group had it: 2027, with Noa.
    const inTenDays = new Date(Date.now() + 10 * 86_400_000);
    const two = (n) => String(n).padStart(2, '0');
    const day = `${inTenDays.getFullYear()}-${two(inTenDays.getMonth() + 1)}-${two(inTenDays.getDate())}`;
    await page.goto(`${base}/new`);
    await page.getByLabel('שנה').fill('2027');
    for (const country of ['ישראל', 'איטליה', 'צרפת'])
      await page.getByRole('button', { name: country, exact: true }).click();
    await page.getByRole('button', { name: /יצירת הגמר/ }).click();
    await atHash(page, '#/2027/players');
    for (const [name, picks] of [
      ['נועה', ['isr', 'ital', 'fran']],
      ['אני', ['fran']],
    ]) {
      await page.getByLabel('הוספת שחקן חדש').fill(name);
      await page.getByRole('button', { name: 'הוספה', exact: true }).click();
      const row = page.getByRole('listitem').filter({ hasText: name });
      await row.getByRole('button', { name: /חיזוי/ }).click();
      const editor = page.getByRole('dialog', { name: `החיזוי של ${name}` });
      for (const typed of picks) {
        await editor.getByRole('combobox').fill(typed);
        await editor.getByRole('combobox').press('Enter');
      }
      await editor.getByRole('button', { name: /שמירת חיזוי/ }).click();
      await row.getByText(picks.length === 3 ? 'הושלם' : '1/3').waitFor();
    }
    await bar.getByRole('link', { name: 'הבית' }).click();
    const offer = page.getByRole('region', { name: 'ניחושים של 2027 שמורים במכשיר הזה' });
    await offer.getByText(/קודם פותחים את 2027/).waitFor();
    await offer.getByRole('link', { name: 'ניהול הקבוצה' }).click();
    await page.getByRole('combobox', { name: /^שנה/ }).selectOption('2027');
    await page.getByLabel('תאריך הגמר').fill(day);
    await page.getByRole('button', { name: 'פרסום בקבוצה' }).click();
    await page.getByRole('heading', { level: 1, name: /החיזויים של 2027/ }).waitFor();
    await bar.getByRole('link', { name: 'הבית' }).click();
    await offer.getByLabel('מי מהם זה אתם?').selectOption({ label: 'אני' });
    await offer.getByRole('button', { name: 'העברה לקבוצה' }).click();
    await page.getByRole('heading', { name: 'הניחושים של 2027 עברו לקבוצה' }).waitFor();
    await page.getByRole('heading', { level: 1, name: 'הניחוש שלך בעבודה: 1 מתוך 3' }).waitFor();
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
    await page.getByRole('link', { name: 'מצב תכנון' }).click();
    await atHash(page, '#/2027/plan');
    await page.getByText(/הניחוש השמור שלך לא ישתנה/).waitFor();
    await bar.locator('a[aria-current="page"]', { hasText: 'הניחוש שלי' }).waitFor();
    await page.getByRole('button', { name: 'העשירייה', exact: true }).click();
    await page.getByText('שיר 2 מתוך 3').waitFor();
    await page.getByRole('link', { name: 'לניחוש שלי' }).click();
    await page.getByText('בעבודה: 1 מתוך 3').waitFor();
    await page.getByRole('link', { name: 'מצב תכנון' }).click();
    await page.getByText('שיר 2 מתוך 3').waitFor();
    await page.getByRole('button', { name: 'התחתית', exact: true }).click();
    await page.getByRole('button', { name: 'האמצע', exact: true }).click();
    await page.getByRole('button', { name: 'שמירה כניחוש שלי' }).click();
    await page.getByRole('heading', { level: 1, name: /החיזויים של 2027/ }).waitFor();
    await page.getByText('מוכן', { exact: true }).waitFor();
    step('planning: built in drawers and saved in the group as my prediction');

    // The English pages call the archive's people by their English names.
    await page.goto(`${base}/2026`);
    await bar.getByRole('button', { name: /החשבון של/ }).click();
    await page.getByRole('button', { name: 'Switch to English' }).last().click();
    await page.getByRole('link', { name: /Matan/ }).first().waitFor();
    step('results: in English, with the English names the group keeps');
  };

  // ---------- A build without a server: this device's own finals ----------
  const onDevice = async (page, base) => {
    await page.goto(`${base}/2026/players`);
    await page.getByLabel('הוספת שחקן חדש').fill('טל');
    await page.getByRole('button', { name: 'הוספה', exact: true }).click();
    await page
      .getByRole('listitem')
      .filter({ hasText: 'טל' })
      .getByRole('button', { name: /חיזוי/ })
      .click();
    const editor = page.getByRole('dialog', { name: /החיזוי של טל/ });
    const search = editor.getByRole('combobox');
    for (const typed of ['בולג', 'isr']) {
      await search.fill(typed);
      await search.press('Enter');
    }
    await editor.getByText('2 / 25 מדינות').waitFor();
    await editor.getByRole('button', { name: /שמירת חיזוי/ }).click();
    await page.getByRole('listitem').filter({ hasText: 'טל' }).getByText('2/25').waitFor();
    await page.reload();
    await page.getByRole('listitem').filter({ hasText: 'טל' }).getByText('2/25').waitFor();
    step('players: typing countries builds a prediction, kept after a reload');

    await page.goto(`${base}/2026/semi-1`);
    await page.getByRole('link', { name: 'חצי גמר 1', exact: true }).waitFor();
    await page.getByRole('listitem').filter({ hasText: 'אורי' }).getByText('18').waitFor();
    await page.getByRole('button', { name: 'הבחירה: מתן' }).click();
    const pick = page.getByRole('dialog', { name: /הבחירה של מתן/ });
    const perfect = ['פינלנד', 'ישראל', 'שוודיה', 'יוון', 'סרביה', 'ליטא', 'מולדובה', 'פולין'];
    for (const country of [...perfect, 'קרואטיה', 'בלגיה', 'אסטוניה'])
      await pick.getByRole('button', { name: country, exact: false }).first().click();
    await pick.getByText('10/10 עולות').waitFor();
    await pick.getByText('אסטוניה', { exact: true }).last().waitFor();
    await pick.getByRole('button', { name: /שמירת הבחירה/ }).click();
    await page.getByRole('listitem').filter({ hasText: 'מתן' }).getByText('20').first().waitFor();
    step('semis: a pick by tapping scores the semi');

    // 2026 has no season table: not everyone predicted every stage.
    assert.equal(await page.getByRole('link', { name: 'העונה', exact: true }).count(), 0);
    await page.goto(`${base}/2026/settings`);
    const seasonSwitch = page.getByRole('switch', { name: /טבלת עונה/ });
    assert.equal(await seasonSwitch.getAttribute('aria-checked'), 'false');
    await seasonSwitch.click();
    await page.getByRole('link', { name: 'העונה', exact: true }).click();
    await atHash(page, '#/2026/season');
    const matan = page.getByRole('table').getByRole('row', { name: /מתן/ });
    await matan.getByText('+5').waitFor();
    await matan.getByText('200', { exact: true }).waitFor();
    step('season: switched on in the settings, with the bonus of a perfect semi');

    await page.goto(`${base}/2026/settings`);
    await page.getByRole('switch', { name: /ג'וקר/ }).click();
    await page.goto(`${base}/2026/players`);
    await page
      .getByRole('listitem')
      .filter({ hasText: 'מתן' })
      .getByRole('button', { name: /עריכה/ })
      .click();
    const editing = page.getByRole('dialog', { name: /החיזוי של מתן/ });
    await editing.getByRole('button', { name: "ג'וקר: פינלנד" }).click();
    await editing.getByRole('button', { name: /שמירת חיזוי/ }).click();
    await page.goto(`${base}/2026/player/matan`);
    await page.getByRole('dialog', { name: 'מתן' }).getByText('×2').waitFor();
    step('joker: switched on in the settings, starred in the editor, counted twice');

    await page.goto(`${base}/2024/players`);
    await atHash(page, '#/2024/players');
    await page.getByRole('listitem').filter({ hasText: 'עדי' }).getByText('הושלם').waitFor();
    step('earlier years: on the device too, each at its own address');

    await page.goto(`${base}/2026/settings`);
    await page.getByRole('heading', { name: /המדינות בחצי גמר 2/ }).waitFor();
    await page.getByRole('button', { name: 'עריכה' }).nth(1).click();
    const chooser = page.getByRole('dialog', { name: 'המדינות בחצי גמר 1' });
    assert.ok(await chooser.getByRole('button', { name: /בולגריה/ }).isDisabled());
    await chooser.getByRole('button', { name: 'ביטול' }).click();
    step('settings: the final and each semi set apart; a country is in one semi only');

    await page.goto(`${base}/new`);
    await page.getByLabel('שנה').fill('2027');
    for (const country of ['ישראל', 'איטליה', 'צרפת'])
      await page.getByRole('button', { name: country, exact: true }).click();
    await page.getByRole('button', { name: /יצירת הגמר/ }).click();
    await atHash(page, '#/2027/players');
    await page.getByText('מדינות בגמר (3)').waitFor();
    step('new final: 2027 with three countries');

    const inTen = new Date(Date.now() + 10 * 86_400_000);
    const pad = (n) => String(n).padStart(2, '0');
    await page.goto(`${base}/2027/settings`);
    await page
      .getByLabel(/תאריך הגמר/)
      .fill(`${inTen.getFullYear()}-${pad(inTen.getMonth() + 1)}-${pad(inTen.getDate())}`);
    await page.goto(`${base}/`);
    const countdown = page.getByRole('link', { name: /ימים לגמר 2027/ });
    await countdown.getByText('10', { exact: true }).waitFor();
    step('countdown: the date of the final, set in the settings, counted down on the home page');

    await page.goto(`${base}/2027/players`);
    await page.getByLabel('הוספת שחקן חדש').fill('נועה');
    await page.getByRole('button', { name: 'הוספה', exact: true }).click();
    await page.getByRole('link', { name: /מצב תכנון/ }).click();
    await atHash(page, '#/2027/plan');
    await page.getByRole('button', { name: /נועה/ }).click();
    await page.getByText('שיר 1 מתוך 3').waitFor();
    await page.getByRole('button', { name: /פספסתי/ }).click();
    await page.getByRole('button', { name: 'העשירייה', exact: true }).click();
    await page.getByRole('button', { name: 'העשירייה', exact: true }).click();
    await page.getByRole('button', { name: 'למקום 1 במגירה' }).click();
    await page.reload();
    await page.getByRole('button', { name: /נועה/ }).click();
    await page.getByText('שיר 3 מתוך 3').waitFor();
    await page.getByText('חוזרים לשיר שפספסת').waitFor();
    await page.getByRole('button', { name: 'התחתית', exact: true }).click();
    await page.getByRole('button', { name: /שמירה כחיזוי של נועה/ }).click();
    await atHash(page, '#/2027/players');
    await page.getByRole('listitem').filter({ hasText: 'נועה' }).getByText('הושלם').waitFor();
    step(
      'planning mode: drawers, a place inside one, a missed song back at the end, kept after a reload, saved',
    );
  };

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
  archivePage.on('dialog', (dialog) => dialog.accept());
  await archivePage.goto(url);
  await signIn(archivePage, ARCHIVE_OWNER, 'מתן');
  await archivePage.getByRole('banner').getByRole('link', { name: 'החברים' }).waitFor();
  const archiveState = await past.storageState();
  const { context: plain, page: localPage } = await open(
    { viewport: { width: 1280, height: 800 }, locale: 'he-IL' },
    'device',
  );
  await localPage.goto(local.resolvedUrls.local[0]);
  // Three people on three pages: they never meet, so they run side by side.
  const beside = Promise.all([
    viewing(archivePage).then(() => past.close()),
    onDevice(localPage, `${local.resolvedUrls.local[0]}#`).then(() => plain.close()),
  ]);
  // Its failure is reported where it is awaited, below.
  beside.catch(() => undefined);

  // Signing in: an account in no group is asked to open one, whatever the address.
  page.on('dialog', (dialog) => dialog.accept(dialog.type() === 'prompt' ? 'החברים' : undefined));
  await signIn(page, 'matan@example.test', 'מתן לביא');
  await page.getByText('אתם עוד לא בקבוצה').waitFor();
  assert.equal(await page.getByRole('navigation').count(), 0, 'in no group, there are no screens');
  await page.getByLabel('שם הקבוצה').fill('החברים');
  await page.getByLabel('השם שלך בקבוצה').fill('מתן');
  await page.getByRole('button', { name: 'פתיחה' }).click();
  await page.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  const bar = page.getByRole('banner');
  await bar.getByRole('link', { name: 'החברים' }).waitFor();
  await bar.getByRole('link', { name: 'הניחוש שלי' }).click();
  await atHash(page, '#/mine');
  await page.getByText('הקבוצה עוד לא משחקת אף שנה.').waitFor();
  await bar.getByRole('link', { name: 'הבית' }).click();
  await page.getByRole('heading', { level: 1, name: 'השנה עוד לא נפתחה' }).waitFor();
  step('account: signed in, a first group opened, its name in the bar and the four screens');

  await account(page).click();
  const menu = page.locator('[popover]:popover-open');
  await menu.getByText('מנהל', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' }).catch(() => undefined);
  assert.equal(await menu.count(), 0, 'Escape closes the menu');
  await account(page).click();
  await menu.getByRole('link', { name: 'קבוצה נוספת' }).click();
  await atHash(page, '#/groups');
  assert.equal(await menu.count(), 0, 'a choice closes the menu');
  await page.getByLabel('שם הקבוצה').fill('המשרד');
  await page.getByLabel('השם שלך בקבוצה').fill('מתן');
  await page.getByRole('button', { name: 'פתיחה' }).click();
  await bar.getByRole('button', { name: 'החלפת קבוצה: המשרד' }).click();
  await menu.getByRole('button', { name: 'החברים' }).click();
  await bar.getByRole('button', { name: 'החלפת קבוצה: החברים' }).waitFor();
  await page.reload();
  await bar.getByRole('button', { name: 'החלפת קבוצה: החברים' }).waitFor();
  step('account: the menu, a second group, and moving between them, kept after a reload');

  // ---------- Groups, through the real Worker (tests/e2e/api.mjs) ----------
  await account(page).click();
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
  adi.on('dialog', (dialog) => dialog.accept());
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
  await adi2.getByRole('banner').getByRole('link', { name: 'החברים' }).waitFor();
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
  dana.on('dialog', (dialog) => dialog.accept());
  await dana.goto(invite);
  await signIn(dana, 'dana@example.test', 'דנה');
  await dana.getByRole('heading', { level: 1, name: 'מי אתם?' }).waitFor();
  await dana.getByLabel('השם שלכם').waitFor();
  assert.equal(await dana.getByRole('button', { name: /עדי|מתן/ }).count(), 0);
  step('groups: the same person on a second phone; names already held are never offered');

  // A year in the group: published from this device's 2026, a date far ahead so it is open.
  await page.reload();
  await page.getByRole('combobox', { name: /^שנה/ }).selectOption('2026');
  await page.getByLabel('תאריך הגמר').fill('2099-05-16');
  await page.getByRole('button', { name: 'פרסום בקבוצה' }).click();
  await page.getByRole('heading', { level: 1, name: /החיזויים של 2026/ }).waitFor();
  await page.getByRole('link', { name: 'חצי גמר 1', exact: true }).waitFor();
  await page.getByText(/פתוח לשינויים, גם במהלך השידור/).waitFor();
  // The home page knows at once: a year to predict, and the days to its final.
  await bar.getByRole('link', { name: 'הבית' }).click();
  await page.getByRole('heading', { level: 1, name: 'הניחוש שלך עוד לא הוזן' }).waitFor();
  await page.getByRole('link', { name: /ימים לגמר 2026/ }).waitFor();
  await page.getByRole('link', { name: 'לניחוש שלי' }).click();
  await page.getByRole('button', { name: 'הזנת חיזוי' }).click();
  const mine = page.getByRole('dialog', { name: 'החיזוי שלי' });
  const final2026 = [
    'Bulgaria',
    'Israel',
    'Romania',
    'Australia',
    'Italy',
    'Finland',
    'Denmark',
    'Moldova',
    'Ukraine',
    'Greece',
    'France',
    'Poland',
    'Albania',
    'Norway',
    'Croatia',
    'Czechia',
    'Serbia',
    'Malta',
    'Cyprus',
    'Sweden',
    'Belgium',
    'Lithuania',
    'Germany',
    'Austria',
    'United Kingdom',
  ];
  for (const country of final2026) {
    await mine.getByRole('combobox').fill(country);
    await mine.getByRole('combobox').press('Enter');
  }
  await mine.getByText('25 / 25 מדינות').waitFor();
  await mine.getByRole('button', { name: /שמירת חיזוי/ }).click();
  await page.getByText('מוכן', { exact: true }).waitFor();
  step("group year: published from this device's year, open, and a prediction saved");

  await adi.getByRole('link', { name: 'הניחוש שלי' }).click();
  await adi.getByRole('heading', { level: 1, name: /החיזויים של 2026/ }).waitFor();
  await adi.getByText('עוד לא הזנת חיזוי.').waitFor();
  await adi.getByText('החיזויים של כולם ייחשפו כשהשלב ייסגר.').waitFor();
  assert.equal(await adi.getByRole('button', { name: 'סגירת הניחושים עכשיו' }).count(), 0);
  assert.equal(await adi.getByRole('heading', { name: 'החיזויים של כולם' }).count(), 0);
  await noOverflow(adi, 'group year on a phone');
  // Planning with nothing saved yet: each step is in the group at once.
  await adi.getByRole('link', { name: 'מצב תכנון' }).click();
  await adi.getByText(/כל צעד נשמר בקבוצה/).waitFor();
  await adi.getByRole('button', { name: 'העשירייה', exact: true }).click();
  await adi.getByText('שיר 2 מתוך 25').waitFor();
  await noOverflow(adi, 'planning on a phone');
  await adi.getByRole('link', { name: 'לניחוש שלי' }).click();
  await adi.getByText('בעבודה: 1 מתוך 25').waitFor();
  await adi.getByRole('button', { name: 'עריכת החיזוי' }).click();
  const hers = adi.getByRole('dialog', { name: 'החיזוי שלי' });
  await hers.getByRole('combobox').fill('Israel');
  await hers.getByRole('combobox').press('Enter');
  await hers.getByRole('button', { name: /שמירת חיזוי/ }).click();
  await adi.getByText('בעבודה: 2 מתוך 25').waitFor();
  step("group year: a player sees who is done, not what they predicted, and can't close it");

  await page.getByRole('button', { name: 'סגירת הניחושים עכשיו' }).click();
  await page.getByText(/הניחושים נסגרו ביום/).waitFor();
  await page.getByRole('heading', { name: 'החיזויים של כולם' }).waitFor();
  await page.getByText('הטבלה תופיע כשמנהל יזין את התוצאה הרשמית.').waitFor();
  await page.getByRole('button', { name: 'הזנת התוצאה הרשמית' }).click();
  const official = page.getByRole('dialog', { name: 'התוצאה הרשמית' });
  // Started from this phone's copy of 2026, the archive's.
  await official.getByText('25 / 25 מדינות').waitFor();
  await official.getByRole('button', { name: 'שמירת התוצאה' }).click();
  await page.getByText('25 בול').waitFor();
  await adi.reload();
  await adi.getByRole('heading', { name: 'החיזויים של כולם' }).waitFor();
  await adi.getByText('25 בול').waitFor();
  assert.equal(await adi.getByRole('button', { name: 'הזנת חיזוי' }).count(), 0);
  assert.equal(await adi.getByRole('button', { name: 'הזנת התוצאה הרשמית' }).count(), 0);
  // And the screens everyone looks at show it, for each of them.
  for (const p of [page, adi]) {
    await p.goto(`${base}/`);
    await p.getByRole('region', { name: 'הטבלה · 2026' }).getByText('מתן').first().waitFor();
    await p.goto(`${base}/2026`);
    await p.getByRole('heading', { name: 'תוצאות רשמיות' }).waitFor();
    await p.goBack();
    await p.goBack();
  }
  for (const p of [page, adi]) {
    await p.getByRole('link', { name: 'חזרה לקבוצה' }).click();
    await p.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  }
  step(
    "group year: a manager closes it as the results begin; everyone's predictions and the table",
  );

  await page.reload();
  const adiRow = page.getByRole('listitem').filter({ hasText: 'עדי' });
  await adiRow.getByRole('button', { name: 'מינוי למנהל' }).click();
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
  await adi.getByRole('button', { name: 'יציאה מהקבוצה' }).click();
  await adi.getByText('אתם עוד לא בקבוצה').waitFor();
  await phoneA.close();
  await dana.goto((await page.locator('p[dir="ltr"]').innerText()).trim());
  await dana.getByRole('button', { name: 'אני חדש כאן' }).waitFor();
  await dana.getByRole('button', { name: /עדי.*ניחושים מ-2026/ }).click();
  await dana.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  await dana.getByRole('button', { name: 'החשבון של עדי' }).waitFor();
  await phoneD.close();
  step('groups: a player leaves; their name waits, and is taken back with one tap');

  await page.reload();
  await page.getByRole('button', { name: 'מחיקת הקבוצה' }).click();
  await bar.getByRole('link', { name: 'המשרד' }).waitFor();
  await account(page).click();
  await menu.getByRole('button', { name: 'מחיקת החשבון שלי' }).click();
  await page.getByRole('button', { name: 'התחברות עם Google' }).waitFor();
  assert.equal(
    await page.evaluate(() => localStorage.getItem('eurorank:session')),
    null,
    'the session is gone from the device',
  );
  step('groups: the group is deleted by typing its name, then the account, and the site closes');

  // What is kept, in the footer, in both languages.
  await page.getByRole('contentinfo').getByRole('link', { name: 'פרטיות' }).click();
  await page.getByRole('heading', { level: 1, name: /מדיניות פרטיות/ }).waitFor();
  await page.getByText(/אנחנו לא שומרים שם, כתובת מייל או תמונה/).waitFor();
  step('privacy: the page says what is kept, linked from the footer');

  await page.getByRole('button', { name: 'Switch to English' }).click();
  assert.equal(await page.evaluate(() => document.documentElement.dir), 'ltr');
  await page.reload();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
  step('desktop: English, left to right, remembered after a reload');
  await desk.close();

  await beside;

  // ---------- Phone, every screen, both languages ----------
  const screens = [
    '/',
    '/2026',
    '/2026/players',
    '/2026/stats',
    '/2026/semi-1',
    '/2026/season',
    '/2026/settings',
    '/2026/reveal',
    '/2026/plan',
    '/2025/semi-2',
    '/mine',
    '/groups',
    '/privacy',
    '/history',
    '/new',
    `/2026/player/${matanId}`,
  ];
  // One sign-in for every phone below: each opens with the state it left on the device.
  const { context: first, page: noa } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'noa',
  );
  await noa.goto(url);
  await noOverflow(noa, 'the opening page on a phone');
  await signIn(noa, 'noa@example.test', 'נועה');
  await noa.getByLabel('שם הקבוצה').fill('קבוצה עם שם ארוך במיוחד');
  await noa.getByLabel('השם שלך בקבוצה').fill('נועה');
  await noa.getByRole('button', { name: 'פתיחה' }).click();
  await noa.getByRole('link', { name: 'הניחוש שלי' }).waitFor();
  const storageState = await first.storageState();
  await first.close();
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
    }
    step(`phone ${locale}: every screen fits the width`);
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
  await Promise.all(
    [server, local].map((s) => new Promise((resolve) => s.httpServer.close(resolve))),
  );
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
