// A group's manager: roles, a new link, someone who leaves, and the group's name.
import assert from 'node:assert/strict';
import { devices } from 'playwright';

export async function run(site) {
  const { step, open, pill, inMenu, page, menu, invite, phoneA, adi, phoneD, dana } = site;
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

  // Someone who has not signed in: a nickname, waiting on the list, and off it again.
  await page.getByRole('button', { name: 'הוספת משתתף' }).click();
  await site.accessible(page, 'adding a player');
  await page.getByRole('textbox', { name: 'כינוי' }).fill('סבתא');
  await page.getByRole('button', { name: 'הוספה', exact: true }).click();
  await page.getByRole('button', { name: 'פעולות: סבתא' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'הוצאה מהקבוצה' }).click();
  await page.getByRole('button', { name: 'פעולות: סבתא' }).waitFor({ state: 'detached' });
  step('groups: a manager adds a nickname for someone not signed in, and takes it off');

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
  step('groups: a player leaves; their name waits, and is taken back with one tap');

  await site.settled(page);
  await page.reload();
  await page.getByRole('button', { name: 'פעולות: עדי' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'הוצאה מהקבוצה' }).click();
  await adiRow.getByText('עוד לא התחבר/ה · הכינוי שמור').waitFor();
  await dana.reload();
  await dana.getByText('אתם עוד לא בקבוצה').waitFor();
  await phoneD.close();
  step('groups: a manager takes a player out; the name and its predictions stay');

  await site.settled(page);
  await page.reload();
  // The name is a manager's to change; deleting is folded away and marked.
  await page.getByRole('button', { name: 'שינוי שם הקבוצה' }).click();
  await page.getByRole('textbox', { name: 'שם הקבוצה' }).fill('המשרד החדש');
  await page.getByRole('button', { name: 'שמירת השם' }).click();
  await page.getByRole('heading', { level: 1, name: 'המשרד החדש' }).waitFor();
  await page.getByRole('button', { name: 'שינוי שם הקבוצה' }).click();
  await page.getByRole('textbox', { name: 'שם הקבוצה' }).fill('החברים');
  await page.getByRole('button', { name: 'שמירת השם' }).click();
  await page.getByRole('heading', { level: 1, name: 'החברים', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'מחיקת הקבוצה' }).count(), 0);
  step('groups: a manager renames the group');
}
