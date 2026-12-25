// The way in, signed out: the page, its policy, the name and the files a link carries.
import assert from 'node:assert/strict';
import { version } from '../lib.mjs';

export async function run(site) {
  const { url, base, step, open } = site;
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
  // The O of the name is a picture: pulled at, it must not come off as one.
  const o = page.getByRole('main').getByRole('img', { name: 'Douze' }).locator('img');
  const at = await o.boundingBox();
  await page.evaluate(() => {
    window.dragged = 0;
    document.addEventListener('dragstart', () => window.dragged++);
  });
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x - 60, at.y + 40, { steps: 5 });
  await page.mouse.up();
  assert.equal(await page.evaluate(() => window.dragged), 0, 'the ball of the name stays put');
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
  return { at, desk, page };
}
