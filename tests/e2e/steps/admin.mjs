// The site's admin: who it is, the numbers, failures, the message and the brakes.
import assert from 'node:assert/strict';
import { version } from '../lib.mjs';

export async function run(site) {
  const { url, base, api, step, open, account, page, menu } = site;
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
  // Two devices opened the site today, the archive's owner's too, and both signed in.
  const visits = numbers.getByRole('definition');
  assert.deepEqual((await visits.allInnerTexts()).slice(-3), ['2', '2', '2']);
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
  // A person's own words, sent from the screen they are on, are read here until handled.
  await page.getByText('אין דיווחים שמחכים.').waitFor();
  await account(page).click();
  await menu.getByRole('button', { name: 'דיווח על תקלה' }).click();
  const form = page.getByRole('dialog', { name: 'דיווח על תקלה' });
  await form.getByText('נא לא לכתוב פרטים אישיים.').waitFor();
  await form.getByLabel('מה השתבש?').fill('הכפתור לא נלחץ');
  await site.accessible(page, 'the problem report');
  await form.getByRole('button', { name: 'שליחת הדיווח' }).click();
  await page.getByText('הדיווח נשלח. תודה!').waitFor();
  await page.reload();
  const reports = page.getByRole('region', { name: 'דיווחים על תקלות' });
  await reports.getByText('הכפתור לא נלחץ').waitFor();
  await reports.getByText(`admin · ${version}`).waitFor();
  await reports.getByRole('button', { name: 'טופל' }).click();
  await reports.getByText('אין דיווחים שמחכים.').waitFor();
  step('admin: a problem report is sent from the menu, read, and deleted once handled');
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
}
