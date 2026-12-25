// Signed out again: privacy, the open pages, and English kept.
import assert from 'node:assert/strict';
import { PRIVACY_PAGE as PRIVACY } from '../../../shared/privacyPage.ts';
import { version } from '../lib.mjs';

export async function run(site) {
  const { base, step, desk, page } = site;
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
}
