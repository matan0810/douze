// An invitation, a friend on a phone, a second phone, and a name already held.
import assert from 'node:assert/strict';
import { devices } from 'playwright';

export async function run(site) {
  const { url, step, open, noOverflow, signIn, pill, page, menu } = site;
  // ---------- Groups, through the real Worker (tests/e2e/api.mjs) ----------
  await pill(page, 'החברים').click();
  await menu.getByRole('link', { name: 'ניהול הקבוצה' }).click();
  await page.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  const owner = page.getByRole('listitem').filter({ hasText: 'מתן' });
  await owner.getByText('מנהל', { exact: true }).waitFor();
  const invite = (await page.locator('p[dir="ltr"]').innerText()).trim();
  assert.match(
    invite,
    /#\/join\/[\w-]{22}\/[\w-]{43}$/,
    'the invitation carries its secret after #',
  );
  step('groups: a group is opened, with its owner and an invitation link');

  const { context: phoneA, page: adi } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'adi',
  );
  await adi.goto(invite);
  await adi.getByText('הוזמנתם לקבוצה "החברים"').waitFor();
  await signIn(adi, 'adi@example.test', 'עדי כהן');
  // No name waits for its person here, so the new one is asked at once.
  await adi.getByLabel('הכינוי שלכם').fill('עדי');
  await adi.getByRole('button', { name: 'הצטרפות' }).click();
  await adi.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  assert.match(
    await adi.evaluate(() => location.hash),
    /^#\/group\/[\w-]{22}$/,
    'the secret left the address',
  );
  await adi.getByRole('listitem').filter({ hasText: 'עדי' }).getByText('שחקן').waitFor();
  await noOverflow(adi, 'group page on a phone');
  step('groups: a friend joins from the link on a phone, and the secret leaves the address');

  // The link is the group's, not this device's: its manager has it again with nothing kept here.
  const kept = () => page.evaluate(() => localStorage.getItem('eurorank:invites'));
  assert.equal(await kept(), null);
  await page.reload();
  await page.getByText(invite, { exact: true }).waitFor();
  // A link from before the server kept them, on the device that made it: the same one goes on.
  site.api.forgetInvites();
  await page.evaluate((link) => {
    const [, , id, secret] = new URL(link).hash.split('/');
    localStorage.setItem('eurorank:invites', JSON.stringify({ [id]: secret }));
  }, invite);
  await page.reload();
  await page.getByText(invite, { exact: true }).waitFor();
  assert.equal(await kept(), null, 'handed over, and forgotten here');
  await page.reload();
  await page.getByText(invite, { exact: true }).waitFor();
  step(
    'groups: the link is there after a reload, not on the device, and an old one is handed over',
  );

  // The same person on another phone: signing in is enough, the group is theirs there too.
  const { context: phoneB, page: adi2 } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'adi2',
  );
  await adi2.goto(url);
  await signIn(adi2, 'adi@example.test', 'עדי כהן');
  await pill(adi2, 'החברים').waitFor();
  await adi2.getByRole('button', { name: 'החשבון של עדי' }).waitFor();
  // The invitation again, on that phone: already in, straight to the group.
  await adi2.goto(invite);
  await adi2.getByRole('heading', { level: 1, name: 'החברים' }).waitFor();
  await phoneB.close();
  // Someone else with the link: a name already held is never offered.
  const { context: phoneD, page: dana } = await open(
    { ...devices['iPhone 13'], locale: 'he-IL' },
    'dana',
  );
  await dana.goto(invite);
  await signIn(dana, 'dana@example.test', 'דנה');
  await dana.getByRole('heading', { level: 1, name: 'מי אתם?' }).waitFor();
  await dana.getByLabel('הכינוי שלכם').waitFor();
  assert.equal(await dana.getByRole('button', { name: /עדי|מתן/ }).count(), 0);
  step('groups: the same person on a second phone; names already held are never offered');
  return { invite, phoneA, adi, phoneD, dana };
}
