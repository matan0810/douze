// Taking the data home: a year from its results, everything from the settings.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function run({ base, step, open, archiveState }) {
  const { context, page } = await open(
    {
      viewport: { width: 1280, height: 800 },
      locale: 'he-IL',
      storageState: archiveState,
      acceptDownloads: true,
    },
    'download',
  );
  const take = async (button) => {
    const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
    return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
  };
  const years = ({ bytes }) =>
    [...new Set(JSON.parse(bytes.toString()).predictions.map((p) => p.year))].sort();

  await page.goto(`${base}/2025`);
  const year = page.getByRole('group', { name: 'הורדת 2025' });
  const sheet = await take(year.getByRole('button', { name: 'אקסל' }));
  assert.match(sheet.name, /^douze-2025_\d{4}-\d\d-\d\d\.xlsx$/);
  assert.equal(sheet.bytes.subarray(0, 2).toString(), 'PK');
  assert.deepEqual(years(await take(year.getByRole('button', { name: 'JSON' }))), [2025]);

  // What is pressed gives way at once, whatever it is.
  const button = year.getByRole('button', { name: 'JSON' });
  await button.hover();
  assert.match(await button.evaluate((el) => getComputedStyle(el).filter), /drop-shadow/);
  await page.mouse.down();
  assert.equal(await button.evaluate((el) => getComputedStyle(el).scale), '0.97');
  await page.mouse.move(1, 1);
  await page.mouse.up();

  await page.goto(`${base}/settings`);
  const all = page.getByRole('region', { name: 'הורדת כל הנתונים' });
  const everything = await take(all.getByRole('button', { name: /JSON/ }));
  assert.match(everything.name, /^douze_\d{4}-\d\d-\d\d\.json$/);
  assert.ok(years(everything).length > 1, 'every year is in the one file');
  await context.close();
  step('download: a year from its results, everything from the settings; a press is answered');
}
