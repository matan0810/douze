// A dress rehearsal of a whole year, with nothing kept or sent.
import assert from 'node:assert/strict';

export async function run(site) {
  const { base, step, atHash, page, bar } = site;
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
}
