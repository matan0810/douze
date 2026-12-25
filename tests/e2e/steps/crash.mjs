// A screen that throws says so and leads home.
import assert from 'node:assert/strict';

export async function run(site) {
  const { url, step, open, accessible } = site;
  // A screen that throws says so and leads home; the site, its bar and the server go on.
  const { context: fallen, page: broken } = await open({ locale: 'he-IL' }, 'crash', {
    expected: /e2e crash/,
  });
  await broken.goto(url);
  await broken.getByRole('button', { name: 'התחברות עם Google' }).waitFor();
  await broken.evaluate(() => {
    // The guide draws its list of questions, and drawing it now throws.
    const { map } = Array.prototype;
    window.mend = () => (Array.prototype.map = map);
    Array.prototype.map = function (...args) {
      if (this[0]?.[0] === 'מה זה ג׳וקר?') throw new TypeError('e2e crash');
      return map.apply(this, args);
    };
  });
  const told = broken.waitForRequest((r) => new URL(r.url()).pathname === '/errors');
  await broken.evaluate(() => (location.hash = '#/how-to-play'));
  await broken.getByRole('alert').getByRole('heading', { name: 'משהו השתבש' }).waitFor();
  assert.match((await told).postData() ?? '', /"screen":"guide","kind":"TypeError"/);
  await accessible(broken, 'a screen that fell');
  await broken.getByRole('banner').getByRole('link', { name: /Douze/ }).waitFor();
  await broken.getByRole('button', { name: 'לדף הראשי' }).click();
  await broken.getByRole('button', { name: 'התחברות עם Google' }).waitFor();
  await broken.evaluate(() => window.mend());
  await broken.evaluate(() => (location.hash = '#/how-to-play'));
  await broken.getByRole('heading', { level: 1, name: 'איך משחקים' }).waitFor();
  await fallen.close();
  step('a screen that throws says so, tells the server, and the way home works');
}
