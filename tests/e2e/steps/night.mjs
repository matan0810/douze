// The night: stages closed, results entered, and every group's table.
import assert from 'node:assert/strict';

export async function run(site) {
  const { base, step, page, adi, after, place, perfect } = site;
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
}
