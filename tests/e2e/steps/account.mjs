// Signing in, the first group, the menus, and the pages open to everyone.
import assert from 'node:assert/strict';
import { ARCHIVE_OWNER } from '../api.mjs';
import { version } from '../lib.mjs';
import { viewing } from './archive.mjs';

export async function run(site) {
  const { url, step, open, signIn, pill, inMenu, account, atHash, page } = site;
  // The archive's owner, on a screen of their own: the group is theirs from the first sign-in.
  const { context: past, page: archivePage } = await open(
    { viewport: { width: 1280, height: 800 }, locale: 'he-IL', acceptDownloads: true },
    'archive',
  );
  await archivePage.goto(url);
  await signIn(archivePage, ARCHIVE_OWNER, 'מתן');
  await pill(archivePage, 'החברים').waitFor();
  const archiveState = await past.storageState();
  await pill(archivePage, 'החברים').click();
  const archiveHref = await inMenu(archivePage, /הקבוצה$/).getAttribute('href');
  await archivePage.keyboard.press('Escape');
  const archiveGroup = archiveHref?.split('/').at(-1);
  // Two people on two pages: they never meet, so they run side by side.
  const beside = viewing(site, archivePage);
  // Its failure is reported where it is awaited, below.
  beside.catch(() => undefined);

  // Signing in: an account in no group is asked to open one, whatever the address.
  await signIn(page, 'matan@example.test', 'מתן לביא');
  await page.getByText('אתם עוד לא בקבוצה').waitFor();
  assert.equal(await page.getByRole('navigation').count(), 0, 'in no group, there are no screens');
  await page.getByLabel('שם הקבוצה').fill('החברים');
  await page.getByLabel('הכינוי שלך בקבוצה').fill('מתן');
  await page.getByRole('button', { name: 'פתיחה' }).click();
  await page.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  const bar = page.getByRole('banner');
  await pill(page, 'החברים').waitFor();
  await bar.getByRole('link', { name: 'הניחוש שלי' }).click();
  await atHash(page, '#/mine');
  await page.getByText(/עוד אין שנה פתוחה/).waitFor();
  await bar.getByRole('link', { name: 'הבית' }).click();
  await page.getByRole('heading', { level: 2, name: 'השנה עוד לא נפתחה' }).waitFor();
  step('account: signed in, a first group opened, its name in the bar and the four screens');

  await account(page).click();
  const menu = page.locator('[popover]:popover-open');
  await menu.getByText('מנהל', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' }).catch(() => undefined);
  assert.equal(await menu.count(), 0, 'Escape closes the menu');
  await pill(page, 'החברים').click();
  await menu.getByRole('link', { name: 'קבוצה נוספת' }).click();
  await atHash(page, '#/groups');
  assert.equal(await menu.count(), 0, 'a choice closes the menu');
  await page.getByLabel('שם הקבוצה').fill('המשרד');
  await page.getByLabel('הכינוי שלך בקבוצה').fill('מתן');
  await page.getByRole('button', { name: 'פתיחה' }).click();
  await pill(page, 'המשרד').click();
  await menu.getByRole('button', { name: 'החברים' }).click();
  await pill(page, 'החברים').waitFor();
  await page.reload();
  await pill(page, 'החברים').waitFor();
  step('account: the menu, a second group, and moving between them, kept after a reload');

  {
    await account(page).click();
    await menu.getByRole('link', { name: 'איך משחקים' }).click();
    await atHash(page, '#/how-to-play');
    await page.getByRole('heading', { level: 1, name: 'איך משחקים' }).waitFor();
    await page.getByRole('heading', { name: 'שיטת הניקוד' }).waitFor();
    await page.getByText('חולקים את המקום').waitFor();
    const answer = page.getByText('נספרות פעמיים');
    assert.equal(await answer.isVisible(), false, 'an answer waits for a tap');
    await page.getByText('מה זה ג׳וקר?').click();
    await answer.waitFor();
    await page.getByRole('link', { name: 'לניחוש שלי' }).click();
    await atHash(page, '#/mine');
    // The rules are one tap from where they matter, and open on the scoring itself.
    await page.getByRole('link', { name: 'הבית' }).click();
    await page.getByRole('link', { name: 'חוקים וניקוד' }).click();
    await atHash(page, '#/how-to-play/scoring');
    await page.waitForFunction(() => {
      const heading = [...document.querySelectorAll('h2')].find((h) =>
        h.textContent.includes('שיטת הניקוד'),
      );
      const top = heading?.getBoundingClientRect().top ?? -1;
      return top >= 0 && top < innerHeight / 2;
    });
    await account(page).click();
    await menu.getByRole('link', { name: 'אודות' }).click();
    await atHash(page, '#/about');
    await page.getByRole('main').getByText(version, { exact: true }).waitFor();
    assert.equal(await page.getByRole('link', { name: 'פרטיות' }).count(), 1, 'once on a page');
    await page.getByRole('link', { name: 'פרטיות' }).click();
    const paper = page.getByRole('dialog', { name: 'פרטיות' });
    await paper.getByRole('button', { name: 'סגירה' }).click();
    await paper.waitFor({ state: 'detached' });
    step('how to play and about: from the menu, each at its own address');
  }
  return { archiveState, archiveGroup, beside, bar, menu, past, archivePage };
}
