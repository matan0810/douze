// The group's year: its options, predictions, planning and the song on stage.
import assert from 'node:assert/strict';

export async function run(site) {
  const { base, step, noOverflow, pill, page, bar, menu, adi } = site;
  // The group's own choices: its manager's, for this group alone.
  await bar.getByRole('link', { name: 'הבית' }).click();
  await page.getByText(/ימים לגמר 2027/).waitFor();
  await pill(page, 'החברים').click();
  await menu.getByRole('link', { name: 'ניהול הקבוצה' }).click();
  for (const name of [/ג'וקר/, /טבלת עונה/]) {
    const option = page.getByRole('switch', { name });
    const was = (await option.getAttribute('aria-checked')) === 'true';
    if (was) continue;
    await option.click();
    await page.getByRole('switch', { name, checked: true }).waitFor();
  }
  await bar.getByRole('link', { name: 'הבית' }).click();
  await page.getByRole('heading', { level: 2, name: 'הניחוש שלך עוד לא הוזן' }).waitFor();
  await page.getByRole('link', { name: 'לניחוש שלי' }).click();
  await page.getByRole('link', { name: 'לניחושים של כולם' }).click();
  await page.getByText(/פתוח לשינויים, גם במהלך השידור/).waitFor();
  await page.getByRole('button', { name: 'הזנת ניחוש' }).click();
  const mine = page.getByRole('dialog', { name: 'הניחוש שלי' });
  const final2027 = ['Israel', 'Sweden', 'Italy', 'France'];
  const place = async (dialog) => {
    for (const country of final2027) {
      await dialog.getByRole('combobox').fill(country);
      await dialog.getByRole('combobox').press('Enter');
    }
    await dialog.getByText('4 / 4 מדינות').waitFor();
  };
  await place(mine);
  await mine.getByRole('button', { name: "ג'וקר: שוודיה" }).click();
  await mine.getByRole('button', { name: /שמירת ניחוש/ }).click();
  await page.getByText('מוכן', { exact: true }).waitFor();
  // A semi, picked by tapping, before it closes.
  await page.getByRole('link', { name: 'חצי גמר 1', exact: true }).click();
  await page.getByRole('button', { name: 'הזנת ניחוש' }).click();
  const pick = page.getByRole('dialog', { name: 'הניחוש שלי' });
  const perfect = ['יוון', 'שוודיה', 'נורווגיה', 'מלטה'];
  for (const country of [...perfect, 'קפריסין'])
    await pick.getByRole('button', { name: country, exact: false }).first().click();
  await pick.getByText('4/4 עולות').waitFor();
  await pick.getByRole('button', { name: /שמירת/ }).click();
  await page.getByText('מוכן', { exact: true }).waitFor();
  step('group year: jokers and a season chosen by the manager, and both predictions saved');

  // With nothing predicted yet, her tab opens on the stage; everyone's page is one tap away.
  await adi.getByRole('link', { name: 'הניחוש שלי' }).click();
  await adi.getByText('שיר 1 מתוך 4').waitFor();
  await adi.getByRole('link', { name: 'לניחושים של כולם' }).click();
  await adi.getByRole('heading', { level: 1, name: /הניחושים של 2027/ }).waitFor();
  await adi.getByText('עוד לא הזנת ניחוש.').waitFor();
  await adi.getByText('הניחושים של כולם ייחשפו כשהשלב ייסגר.').waitFor();
  for (const p of [page, adi])
    assert.equal(await p.getByRole('button', { name: 'סגירת הניחושים עכשיו' }).count(), 0);
  assert.equal(await adi.getByRole('heading', { name: 'הניחושים של כולם' }).count(), 0);
  await noOverflow(adi, 'group year on a phone');
  // Planning with nothing saved yet: each step is in the group at once.
  await adi.getByRole('link', { name: 'ניחוש תוך כדי צפייה' }).click();
  await adi.getByText(/כל צעד נשמר כניחוש שלך/).waitFor();
  await adi.getByRole('button', { name: 'בעשירייה' }).click();
  await adi.getByText('שיר 2 מתוך 4').waitFor();
  await noOverflow(adi, 'planning on a phone');
  // The ball itself, pulled down with a finger into a drawer that has a song: where in it?
  const ball = await adi.locator('[class*="slot"][class*="pulls"]').boundingBox();
  const drawer = await adi.getByRole('button', { name: 'בעשירייה' }).boundingBox();
  await adi.mouse.move(ball.x + ball.width / 2, ball.y + ball.height / 2);
  await adi.mouse.down();
  await adi.mouse.move(ball.x + ball.width / 2, ball.y + ball.height, { steps: 4 });
  await adi.mouse.move(drawer.x + 80, drawer.y + 20, { steps: 4 });
  await adi.mouse.up();
  await adi.getByRole('button', { name: 'למקום 2 במגירה' }).waitFor();
  await adi.getByRole('button', { name: 'חזרה', exact: true }).click();
  await adi.getByText('שיר 2 מתוך 4').waitFor();
  // The admin says which song is on stage, and her phone moves to it when it asks next.
  await page.goto(`${base}/admin/2027`);
  const songs = page.getByRole('group', { name: 'השיר על הבמה' });
  await songs.getByRole('button', { name: /השיר הראשון עולה/ }).click();
  const third = songs.getByRole('listitem').nth(2);
  await third.getByRole('button').click();
  await songs.getByText(/שיר 3 מתוך 4/).waitFor();
  const singing = (await third.getByRole('button').innerText()).replace(/\d+/, '').trim();
  await adi.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await adi.getByRole('heading', { level: 1, name: singing }).waitFor();
  await adi.getByText(/עכשיו על הבמה/).waitFor();
  await songs.getByRole('button', { name: 'השירים נגמרו' }).click();
  await songs.getByRole('button', { name: /השיר הראשון עולה/ }).waitFor();
  await adi.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await adi.getByRole('heading', { level: 1, name: singing }).waitFor({ state: 'detached' });
  step('planning: the phone moves to the song the admin puts on stage');
  await adi.getByRole('link', { name: 'לניחושים של כולם' }).click();
  await adi.getByText('בעבודה: 1 מתוך 4').waitFor();
  await adi.getByRole('button', { name: 'עריכת הניחוש' }).click();
  const hers = adi.getByRole('dialog', { name: 'הניחוש שלי' });
  // Whichever country her plan placed first, one more goes in after it.
  const placed = await hers.getByRole('button', { name: /ישראל/ }).count();
  await hers.getByRole('combobox').fill(placed ? 'Italy' : 'Israel');
  await hers.getByRole('combobox').press('Enter');
  await hers.getByRole('button', { name: /שמירת ניחוש/ }).click();
  await adi.getByText('בעבודה: 2 מתוך 4').waitFor();
  step("group year: a player sees who is done, not what they predicted, and can't close it");
  return { mine, place, perfect };
}
