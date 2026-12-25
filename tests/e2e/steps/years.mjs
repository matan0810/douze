// Years that open another way, and the admin's screens on a phone.
import assert from 'node:assert/strict';
import { devices } from 'playwright';

export async function run(site) {
  const {
    base,
    step,
    open,
    noOverflow,
    accessible,
    atHash,
    desk,
    page,
    adi,
    choose,
    saveDraft,
    publish,
    review,
  } = site;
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
}
