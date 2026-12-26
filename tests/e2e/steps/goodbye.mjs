// Deleting the group, then the account.
import assert from 'node:assert/strict';

export async function run(site) {
  const { api, problems, step, settled, pill, account, page, menu } = site;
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
  await page.getByText('חשבון שלא היה בשימוש 8 שנים נמחק אוטומטית.').waitFor();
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
}
