// Every screen on a phone, in both languages: it fits, and passes axe.
import assert from 'node:assert/strict';
import { devices } from 'playwright';

export async function run(site) {
  const {
    url,
    base,
    step,
    open,
    noOverflow,
    accessible,
    signIn,
    pill,
    atHash,
    archiveState,
    archiveGroup,
    matanId,
  } = site;
  // ---------- Phone, every screen, both languages ----------
  const screens = [
    '/',
    '/2026',
    '/2026/stats',
    '/2026/semi-1',
    '/2026/season',
    '/2026/reveal',
    '/2026/plan',
    '/2025/semi-2',
    '/2025',
    '/2025/stats',
    '/mine',
    '/groups',
    '/history',
    '/how-to-play',
    '/how-to-play/scoring',
    '/about',
    '/settings',
    `/group/${archiveGroup}`,
    `/group/${archiveGroup}/2026`,
    `/group/${archiveGroup}/2027`,
    `/2026/player/${matanId}`,
  ];
  // One sign-in for every phone below: each opens with the state it left on the device.
  const { context: first, page: noa } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'noa',
  );
  await noa.goto(url);
  await noOverflow(noa, 'the opening page on a phone');
  await accessible(noa, 'the opening page');
  await signIn(noa, 'noa@example.test', 'נועה');
  await noa.getByLabel('שם הקבוצה').fill('קבוצה עם שם ארוך במיוחד');
  await noa.getByLabel('הכינוי שלך בקבוצה').fill('נועה');
  await noa.getByRole('button', { name: 'פתיחה' }).click();
  await noa.getByRole('link', { name: 'הניחוש שלי' }).waitFor();
  const storageState = await first.storageState();
  await first.close();
  // Someone on their own gives only their name, and goes straight to predicting.
  const { context: solo, page: gal } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'gal',
  );
  await gal.goto(url);
  await signIn(gal, 'gal@example.test', 'גל');
  await gal.getByRole('button', { name: 'לבד' }).click();
  assert.equal(await gal.getByLabel('שם הקבוצה').count(), 0);
  await gal.getByLabel('הכינוי שלך').fill('גל');
  await noOverflow(gal, 'opening a game alone on a phone');
  await gal.getByRole('button', { name: 'מתחילים לנחש' }).click();
  await atHash(gal, '#/mine');
  await pill(gal, 'הניחושים של גל').waitFor();
  await solo.close();
  step('groups: someone on their own is a group of one, and predicts at once');
  // They only look, so they run side by side.
  const walk = async (locale) => {
    const { context, page: phone } = await open(
      { ...devices['iPhone 13'], locale, storageState: archiveState },
      `phone ${locale}`,
    );
    for (const screen of screens) {
      await phone.goto(`${base}${screen}`);
      await phone
        .getByRole('heading', { level: screen.includes('player/') ? 2 : 1 })
        .first()
        .waitFor();
      await noOverflow(phone, `${locale} ${screen}`);
      await accessible(phone, `${locale} ${screen}`);
    }
    step(`phone ${locale}: every screen fits the width, and passes axe`);
    await context.close();
  };

  // The bar is fixed, so it never makes the page scroll: what does not fit in it is cut.
  const squeeze = async (locale, width) => {
    const { context, page: small } = await open(
      { viewport: { width, height: 700 }, isMobile: true, hasTouch: true, locale, storageState },
      `small ${locale} ${width}`,
    );
    await small.goto(`${base}/2026`);
    await small.getByRole('banner').getByRole('navigation').waitFor();
    const cut = await small.evaluate(() => {
      const bar = document.querySelector('header > div');
      return bar ? bar.scrollWidth - bar.clientWidth : -1;
    });
    assert.ok(cut === 0, `${locale} ${width}px: the bar is ${cut}px wider than the screen`);
    // Nothing in the bar may cover anything else: the name, the group, each tab, the person.
    const overlap = await small.evaluate(() => {
      const parts = [...document.querySelectorAll('header a, header button')].filter(
        (el) => el.getBoundingClientRect().width > 0,
      );
      const boxes = parts.map((el) => el.getBoundingClientRect());
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const [a, b] = [boxes[i], boxes[j]];
          if (
            a &&
            b &&
            a.left < b.right - 1 &&
            b.left < a.right - 1 &&
            a.top < b.bottom - 1 &&
            b.top < a.bottom - 1
          )
            return true;
        }
      return false;
    });
    assert.ok(!overlap, `${locale} ${width}px: parts of the bar cover each other`);
    // The tabs stand at the foot of the screen, each with its word whole.
    const tabs = await small.evaluate(() =>
      [...document.querySelectorAll('header nav a')].map((a) => ({
        bottom: Math.round(a.getBoundingClientRect().bottom),
        cut: a.scrollWidth > a.clientWidth,
      })),
    );
    assert.equal(tabs.length, 4);
    for (const tab of tabs)
      assert.deepEqual(tab, { bottom: 700, cut: false }, `${locale} ${width}px: a tab`);
    await small.getByRole('button', { name: /החשבון של|account/ }).click();
    await small.getByRole('button', { name: /English|עברית/ }).click({ trial: true });
    await context.close();
  };
  await Promise.all([
    ...['he-IL', 'en-US'].map(walk),
    ...['he-IL', 'en-US'].flatMap((l) => [320, 360].map((w) => squeeze(l, w))),
  ]);
  step('small phones (320 and 360 px): the bar and the tabs fit, the menu can be reached');
}
