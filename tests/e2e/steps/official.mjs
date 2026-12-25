// The official year: a draft no group sees, published, and changed.
import assert from 'node:assert/strict';
import { moving, changed } from './archive.mjs';

export async function run(site) {
  const { base, step, account, page, beside, menu, past, archivePage, adi } = site;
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
  await moving(site, archivePage);
  await page.getByRole('button', { name: 'עריכה' }).last().click();
  await choose('המדינות בגמר', ['שוודיה']);
  await publish.waitFor({ state: 'detached' });
  await saveDraft.click();
  await review.getByText('גמר: נוספו שוודיה.').waitFor();
  await publish.click();
  await review.waitFor({ state: 'detached' });
  const after = changed(site, archivePage).then(() => past.close());
  after.catch(() => undefined);
  return { choose, saveDraft, publish, review, after };
}
