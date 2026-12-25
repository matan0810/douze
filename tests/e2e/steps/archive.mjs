// The archive's group: every viewing screen reads it, a year from the device moves into it,
// and a change to an official year reaches it. Run beside the other steps (account, official).
import assert from 'node:assert/strict';

export async function viewing(site, page) {
  const { base, step, accessible, pill, inMenu, atHash } = site;
  const bar = page.getByRole('banner');
  await bar.getByRole('link', { name: 'הבית' }).click();
  const podium = page.getByRole('region', { name: 'הפודיום של הקבוצה' });
  // Until the ceremony is watched here, nothing says who won 2026: Matan's only title.
  await page.getByRole('heading', { level: 2, name: 'התוצאות הגיעו' }).waitFor();
  await podium.getByText('שתי אליפויות').waitFor();
  assert.equal(await podium.getByText('אליפות אחת').count(), 0);
  for (const hidden of ['/2026', '/2026/stats', '/2026/season']) {
    await page.goto(`${base}${hidden}`);
    await page.getByRole('heading', { level: 1, name: 'התוצאות הגיעו' }).waitFor();
    assert.equal(
      await page
        .getByRole('main')
        .getByText(/158|מתן/)
        .count(),
      0,
      `${hidden} keeps the secret`,
    );
  }
  await page.goto(`${base}/history`);
  const sealed = page.getByRole('listitem').filter({ hasText: '2026' });
  await sealed.getByText('טקס החשיפה מחכה לך').waitFor();
  assert.equal(await page.getByText(/158/).count(), 0, 'the history keeps the secret');
  await page.goto(`${base}/2026`);
  await page.getByRole('button', { name: 'ישר לתוצאות' }).click();
  await page.getByRole('heading', { level: 1, name: 'מתן' }).waitFor();
  await page.reload();
  await page.getByRole('heading', { level: 1, name: 'מתן' }).waitFor();
  await bar.getByRole('link', { name: 'הבית' }).click();
  step('invitation: the end is kept until the ceremony, everywhere, or skipped for good');

  for (const [i, [name, titles]] of [
    ['אורי', 'שתי אליפויות'],
    ['מתן', 'אליפות אחת'],
    ['עדי', 'שיא: מקום 2'],
  ].entries()) {
    const stands = podium.getByRole('listitem').nth(i);
    await stands.getByText(name, { exact: true }).waitFor();
    await stands.getByText(titles).waitFor();
  }
  await page.getByRole('heading', { level: 1, name: 'מי באמת מבין באירוויזיון?' }).waitFor();
  await page.getByRole('heading', { level: 2, name: 'השנה עוד לא נפתחה' }).waitFor();
  // The podium fills the stage: right under the title, and right over what waits.
  for (const [width, height] of [
    [390, 844],
    [1280, 800],
  ]) {
    const was = page.viewportSize();
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => {
      const at = (what) => document.querySelector(what)?.getBoundingClientRect();
      const [title, first] = [at('main h1'), at('main ol a[href*="/player/"] canvas')];
      const [floor, words] = [at('main section > div > ol'), at('main h2')];
      return (
        title &&
        first &&
        floor &&
        words &&
        first.top - title.bottom < 60 &&
        words.top - floor.bottom < 60 &&
        words.top > floor.bottom
      );
    });
    await page.setViewportSize(was);
  }
  // The ball is really drawn, and turns: two pictures of it a moment apart differ.
  const picture = () =>
    page.evaluate(() => document.querySelectorAll('canvas')[1].toDataURL().slice(-4000));
  const before = await picture();
  await page.waitForFunction(
    (was) => document.querySelectorAll('canvas')[1].toDataURL().slice(-4000) !== was,
    before,
  );
  await podium.getByRole('link', { name: /אורי/ }).click();
  await page.getByRole('dialog', { name: 'אורי' }).waitFor();
  await page.keyboard.press('Escape');
  step('home: the mirror ball turning, the podium by titles, and what waits for me');

  await page.goto(`${base}/2026`);
  await page.getByRole('heading', { level: 1, name: 'מתן' }).waitFor();
  await page.getByText('אליפות 2026').waitFor();
  const others = page.getByRole('list', { name: 'שאר השחקנים' });
  await others.getByRole('link', { name: /עדי/ }).getByText('2 · 145').waitFor();
  await others.getByRole('link', { name: /אורי/ }).getByText('3 · 139').waitFor();
  // The real order, with where each of the three had put every country.
  const order = page.getByRole('table', { name: 'מה ניחשנו, ומה קרה' });
  assert.equal(await order.getByRole('row').count(), 26, 'a row per country and a header');
  const romania = order.getByRole('row').filter({ hasText: 'רומניה' });
  assert.equal(await romania.getByText('בול').count(), 2);
  await page.getByRole('link', { name: 'מתן 158' }).click();
  await page.waitForFunction(() => /^#\/2026\/player\/[\w-]{22}$/.test(location.hash));
  site.matanId = await page.evaluate(() => location.hash.split('/').at(-1));
  const card = page.getByRole('dialog', { name: 'מתן' });
  await card.getByText('מקום 1 מתוך 3 · 158 נקודות').waitFor();
  await card.getByText('9 מתוך 10 בעשירייה הראשונה').waitFor();
  await card.getByText('אלוף!').waitFor();
  assert.equal(await card.getByRole('listitem').count(), 10);
  await card.getByText('הניקוד, מדינה אחר מדינה').click();
  assert.equal(await card.getByRole('row').count(), 26, 'a row per country and a header');
  await accessible(page, "a player's card, with its table open");
  await page.keyboard.press('Escape');
  await atHash(page, '#/2026');
  step('results: the champion on the stage, the others, the real order, and a card each');

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /שיתוף הטבלה/ }).click();
  assert.equal((await download).suggestedFilename(), 'douze-2026.png');
  step('results: the table as an image');

  // As on a device that has not watched it yet: the ceremony itself opens the results.
  await page.evaluate(() => localStorage.removeItem('eurorank:watched'));
  await page.reload();
  await page.getByRole('heading', { level: 1, name: 'התוצאות הגיעו' }).waitFor();
  await page.getByRole('link', { name: 'טקס החשיפה' }).click();
  await atHash(page, '#/2026/reveal');
  const reveal = page.getByRole('main');
  const on = (name) => reveal.getByRole('button', { name, exact: true }).click();
  const title = (name) => reveal.getByRole('heading', { level: 1, name }).waitFor();
  await title(/שלושה שחקנים/);
  // Before the end a card says what they predicted, and nothing of how it went.
  await reveal.getByRole('button', { name: /מתן/ }).click();
  const early = page.getByRole('dialog', { name: 'מתן' });
  await early.getByText('הניחוש ל־2026').waitFor();
  assert.equal(await early.getByText(/נקודות|מקום/).count(), 0, 'the card keeps the secret');
  assert.equal(await early.getByText('בול', { exact: true }).count(), 0, 'and no hits');
  await page.keyboard.press('Escape');
  await on('מתחילים');
  // It goes on by itself, and can be held and skipped.
  await title(/מקום 25: בריטניה/);
  await title(/מקום 24:/);
  await on('דילוג לעשירייה הראשונה');
  await title(/מקום 10: יוון/);
  // A computer has room for the whole table and for the countries still hidden.
  const table = reveal.getByRole('region', { name: 'הטבלה עכשיו' });
  await table.getByRole('listitem').filter({ hasText: 'מתן' }).first().getByText('93').waitFor();
  await title(/מקום 9:/);
  await on('עצירה');
  await reveal.getByRole('button', { name: 'להמשיך לבד' }).waitFor();
  // Whatever the window's shape, a row keeps its name and its points inside it.
  for (const [width, height] of [
    [1200, 1500],
    [1280, 620],
    [1920, 1080],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    // The columns take a moment to their new height; then the way on is whole.
    await page.waitForFunction(
      () =>
        document.querySelector('main .stage-cta')?.getBoundingClientRect().bottom <= innerHeight,
      null,
      { timeout: 4000 },
    );
    const rows = await table.locator('ol > li:has(strong)').evaluateAll((all) =>
      all.map((li) => {
        const box = li.getBoundingClientRect();
        const points = li.querySelector('strong').getBoundingClientRect();
        const name = li.children[2];
        return {
          out: points.left < box.left || points.right > box.right,
          cut: name.scrollWidth > name.clientWidth,
        };
      }),
    );
    assert.equal(rows.length, 3);
    const what = `the live table at ${width}x${height}: ${JSON.stringify(rows)}`;
    assert.ok(!rows.some((r) => r.out || r.cut), what);
    if (process.env.SHOTS)
      await page.screenshot({ path: `${process.env.SHOTS}/table-${width}x${height}.png` });
  }
  const board = reveal.getByRole('region', { name: 'המדינות' });
  await board.getByText('יוון').waitFor();
  assert.equal(await board.getByText('עוד לא נחשפה').count(), 8);
  assert.equal(await board.getByText('בולגריה').count(), 0, 'the winner stays hidden');
  // The whole screen leaves only the stage, and the keyboard goes on from anywhere.
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await on('מסך מלא');
  await page.getByRole('banner').waitFor({ state: 'hidden' });
  await page.keyboard.press('ArrowLeft');
  await title(/מקום 8:/);
  await on('יציאה ממסך מלא');
  await page.getByRole('banner').waitFor();
  for (let place = 7; place >= 5; place--) await on(`מקום ${place}`);
  // From here the points are kept for the end: the table stays as it was.
  await reveal.getByRole('region', { name: 'הטבלה לפני 5 האחרונות' }).waitFor();
  await reveal.getByText('הנקודות נסתרות עד הסוף').waitFor();
  for (let place = 4; place >= 2; place--) await on(`מקום ${place}`);
  await on('ומי זכתה?');
  await title('בולגריה');
  const believers = reveal.getByRole('region', { name: 'מי האמין בה' });
  assert.match(await believers.getByRole('listitem').first().innerText(), /מתן/);
  await on('ועכשיו, השחקנים');
  await title('אורי');
  await reveal.getByText('139', { exact: true }).waitFor();
  await on('מחיאות כפיים');
  await on('רגע האמת');
  // The two still in stand together, and nothing says who it is.
  await title('נשארו שניים');
  for (const name of ['עדי', 'מתן']) await reveal.getByText(name, { exact: true }).waitFor();
  assert.equal(await reveal.getByText(/158|145/).count(), 0, 'the end stays open');
  // A tap is not enough: the light has to be held on.
  const hold = reveal.getByRole('button', { name: 'להחזיק, עד שהאור נדלק' });
  await hold.click();
  await hold.waitFor();
  const at = await hold.boundingBox();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await title('מתן');
  await page.mouse.up();
  await reveal.getByText('158', { exact: true }).waitFor();
  // Applause is light and sound here alone: nothing is sent.
  const sent = [];
  const listen = (r) => r.method() === 'POST' && sent.push(r.url());
  page.on('request', listen);
  await on('מחיאות כפיים');
  await on('השתקת הכפיים');
  await reveal.getByRole('button', { name: 'השמעת הכפיים' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('eurorank:sound')), 'false');
  await on('מחיאות כפיים');
  page.off('request', listen);
  assert.deepEqual(sent, []);
  await on('כולם לבמה');
  await title('כל הכבוד!');
  assert.equal(await reveal.getByRole('listitem').count(), 3);
  await on('עוד פעם');
  await title(/שלושה שחקנים/);
  await page.goto(`${base}/2026`);
  await page.getByRole('heading', { level: 1, name: 'מתן' }).waitFor();
  step('reveal on a computer: the live table, the hidden places, full screen and keys');
  step('reveal: applause is heard and seen, and never sent');
  step('reveal: country by country to the winner, then the players, up to the champion');

  await page.goto(`${base}/2026/semi-1`);
  await page.getByRole('link', { name: 'חצי גמר 1', exact: true }).waitFor();
  const stage = page.getByRole('main');
  await stage.getByRole('heading', { level: 1, name: 'אורי' }).waitFor();
  await stage.getByText('18', { exact: true }).waitFor();
  const through = stage.getByRole('region', { name: 'מי עלה' });
  assert.equal(await through.getByRole('listitem').count(), 10);
  // Who had a country in 11th place is told from who had it among the ten.
  await through
    .getByText(/\(מקום 11\)/)
    .first()
    .waitFor({ state: 'attached' });
  assert.ok((await through.getByText('11', { exact: true }).count()) > 0);
  // A tap on a player opens what they picked: ten and the eleventh.
  await stage.getByRole('button', { name: /עדי/ }).click();
  const picked = page.getByRole('dialog', { name: 'עדי' });
  assert.equal(await picked.getByRole('listitem').count(), 11);
  await page.keyboard.press('Escape');
  await picked.waitFor({ state: 'hidden' });
  assert.equal(await page.getByRole('button', { name: /הבחירה/ }).count(), 0);
  assert.equal(await page.getByRole('link', { name: 'העונה', exact: true }).count(), 0);
  step('semis: the champion, who qualified and who had said so, and a card of each pick');

  // The earlier years are in the archive and have addresses of their own.
  await page.goto(`${base}/2024/semi-1`);
  await atHash(page, '#/2024/semi-1');
  // Everyone of a semi is on its page with their points: the first as the heading.
  const semi = page.getByRole('main');
  await semi.getByText('מתן').first().waitFor();
  await semi
    .getByText(/\b19\b/)
    .first()
    .waitFor();
  await page.goto(`${base}/2025/semi-1`);
  await atHash(page, '#/2025/semi-1');
  await semi.getByRole('heading', { name: 'מי עלה' }).waitFor();
  for (const name of ['אורי', 'מתן']) await semi.getByText(name).first().waitFor();
  step('earlier years: 2024 and 2025 open at their own addresses, with their semi tables');

  // Results are read only: the site's admin enters them.
  await page.goto(`${base}/2026`);
  await page.getByRole('table', { name: 'מה ניחשנו, ומה קרה' }).waitFor();
  for (const name of [/מצב לייב/, 'עריכה', /איפוס תוצאות/, /להזנת התוצאות/])
    assert.equal(await page.getByRole('button', { name }).count(), 0, `no ${name} button`);
  await page.goto(`${base}/2026/results`);
  await atHash(page, '#/2026');
  step('results: read only, no live mode and no editing');

  // A year that is over: its manager has nothing left to choose in it.
  await pill(page, 'החברים').click();
  await inMenu(page, /הקבוצה$/).click();
  await page.getByText('השנה הסתיימה, ואי אפשר לשנות בה יותר כלום.').waitFor();
  assert.equal(await page.getByRole('switch').count(), 0);
  step('manage: a year that is over offers nothing to change');

  await page.goto(`${base}/2026/stats`);
  const learned = page.getByRole('main');
  const story = learned.getByRole('list', { name: 'מה למדנו' });
  const told = learned.getByRole('heading', { level: 1 });
  await told.waitFor();
  // One thing learned at a time, to the last and round again; each can be asked for.
  const firstTold = await told.innerText();
  await learned.getByRole('button', { name: 'ומה עוד?' }).click();
  await story.getByRole('button', { name: 'האכזבה', pressed: true }).waitFor();
  await story.getByRole('button', { name: 'חוכמת ההמון' }).click();
  await learned.getByText(/שם היה מסיים הניחוש הממוצע/).waitFor();
  await story.getByRole('button', { name: 'הלב הישראלי' }).click();
  await learned.getByRole('heading', { level: 1, name: 'ישראל' }).waitFor();
  assert.notEqual(firstTold, 'ישראל');
  // A flag from the wall goes on the ball.
  const wall = learned.getByRole('region', { name: /מדינה אחר מדינה/ });
  assert.equal(await wall.getByRole('button').count(), 25);
  await wall.getByRole('button', { name: /בולגריה/ }).click();
  await learned.getByRole('heading', { level: 1, name: 'בולגריה' }).waitFor();
  // One person at a time: mine first, then whoever is chosen.
  const persons = learned.getByRole('region', { name: /מה הניחוש אומר עליכם/ });
  await persons.getByText('9 מתוך 10').waitFor();
  await persons.getByRole('button', { name: 'עדי' }).click();
  await persons.getByRole('button', { name: 'עדי', pressed: true }).waitFor();
  await persons.getByRole('heading', { name: /ראש בראש/ }).waitFor();
  await learned.getByRole('heading', { name: /המארחת והחמש הגדולות/ }).waitFor();
  await learned.getByText('מארחת', { exact: true }).waitFor();
  step('stats: what we learned one by one, a flag onto the ball, and one person at a time');

  // With reduced motion the ball is painted only on a change, and must not miss one: from
  // the champion's ball to a flag, pink on Matan's and white at the top of Poland's.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${base}/2026`);
  // A fresh page, so the flag's picture is still to come when it is asked for.
  await page.reload();
  await page.getByRole('heading', { level: 1, name: 'מתן' }).waitFor();
  await page.goto(`${base}/2026/stats`);
  await page.getByRole('heading', { level: 1, name: 'פולין' }).waitFor();
  await page.waitForFunction(
    () => {
      const h1 = document.querySelector('main h1')?.getBoundingClientRect();
      const ball = document.querySelectorAll('canvas')[1];
      const pen = ball?.getContext('2d');
      if (!h1 || !pen) return false;
      // An area, not a point: there is dark between the mirrors.
      const sharp = ball.width / innerWidth;
      const [x, y] = [(h1.x + h1.width / 2 - 50) * sharp, (h1.y - 300) * sharp];
      const { data } = pen.getImageData(x, y, 100, 80);
      let white = 0;
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = data.subarray(i, i + 3);
        if (Math.min(r, g, b) > 150 && Math.max(r, g, b) - Math.min(r, g, b) < 40) white++;
      }
      return white > (data.length / 4) * 0.5;
    },
    undefined,
    { timeout: 5000 },
  );
  await page.emulateMedia({ reducedMotion: null });
  step('the ball: with reduced motion too, it always shows what the page speaks of');

  await page.getByRole('combobox', { name: 'בחירת שנה' }).selectOption({ label: 'כל השנים' });
  await atHash(page, '#/history');
  await page.getByRole('link', { name: /2026/ }).first().waitFor();
  await page.getByRole('heading', { name: /טבלת כל הזמנים/ }).waitFor();
  await page.getByRole('heading', { name: /יריבויות/ }).waitFor();
  // Each number beside its own player: over three finals Ori finished above Matan twice, Matan
  // above Ori once, so the 2 belongs beside Ori and the 1 beside Matan.
  const fixture = page.getByRole('listitem').filter({ hasText: 'אורי' }).filter({ hasText: 'מתן' });
  // The distance from a number to the box of a player's name: nearest edge to its centre.
  const near = async (name, number) => {
    const [who, count] = await Promise.all([
      fixture.getByText(name).first().boundingBox(),
      fixture.getByText(number, { exact: true }).boundingBox(),
    ]);
    if (!who || !count) return Infinity;
    const centre = count.x + count.width / 2;
    return Math.max(who.x - centre, 0, centre - (who.x + who.width));
  };
  assert.ok(
    (await near('אורי', '2')) < (await near('מתן', '2')) &&
      (await near('מתן', '1')) < (await near('אורי', '1')),
    'the rivalry score puts each number beside its player',
  );
  step('history: winners by year, the all-time table and the rivalries');
}

// Once 2027 is official: a year played on this device before then, with Noa.
export async function moving(site, page) {
  const { step, atHash } = site;
  const bar = page.getByRole('banner');
  // Kept on this device by the site as it was before 1.0.0.
  const field = ['israel', 'italy', 'france'];
  const kept = {
    year: 2027,
    finalists: field,
    players: [
      { id: 'p1', name: { he: 'נועה', en: 'Noa' }, order: field },
      { id: 'p2', name: { he: 'אני', en: 'Me' }, order: ['france'] },
    ],
    semis: [],
    date: null,
    hostCountry: null,
    runningOrder: [],
    options: { season: true, joker: false },
  };
  await page.evaluate(
    (game) => localStorage.setItem('eurorank:game:2027', JSON.stringify(game)),
    kept,
  );
  await page.reload();
  await bar.getByRole('link', { name: 'הבית' }).click();
  const offer = page.getByRole('region', { name: 'ניחושים של 2027 שמורים במכשיר הזה' });
  await offer.getByLabel('מי מהם זה אתם?').selectOption({ label: 'אני' });
  await offer.getByRole('button', { name: 'העברה לקבוצה' }).click();
  await page.getByRole('heading', { name: 'הניחושים של 2027 עברו לקבוצה' }).waitFor();
  await page.getByRole('heading', { level: 2, name: 'הניחוש שלך בעבודה: 1 מתוך 3' }).waitFor();
  assert.ok(
    await page.evaluate(() => localStorage.getItem('eurorank:game:2027')),
    'the copy on the device stays until its person says',
  );
  await page.getByRole('button', { name: 'מחיקה מהמכשיר' }).click();
  await page.getByRole('heading', { name: 'הניחושים של 2027 עברו לקבוצה' }).waitFor({
    state: 'detached',
  });
  assert.equal(await page.evaluate(() => localStorage.getItem('eurorank:game:2027')), null);
  await page.getByRole('link', { name: 'לניחוש שלי' }).click();
  await page.getByRole('listitem').filter({ hasText: 'נועה' }).getByText('סיים').waitFor();
  step('move: a year from the device goes into the group, and its copy only on a yes');

  // Planning over a prediction made another way leaves it alone until it is saved.
  await page.getByRole('link', { name: 'ניחוש תוך כדי צפייה' }).click();
  await atHash(page, '#/2027/plan');
  await page.getByText(/הניחוש השמור שלך לא ישתנה/).waitFor();
  await bar.locator('a[aria-current="page"]', { hasText: 'הניחוש שלי' }).waitFor();
  await page.getByRole('button', { name: 'בעשירייה' }).click();
  await page.getByText('שיר 2 מתוך 3').waitFor();
  await page.getByRole('link', { name: 'לניחושים של כולם' }).click();
  await page.getByText('בעבודה: 1 מתוך 3').waitFor();
  await page.getByRole('link', { name: 'ניחוש תוך כדי צפייה' }).click();
  await page.getByText('שיר 2 מתוך 3').waitFor();
  await page.getByRole('button', { name: 'בתחתית' }).click();
  await page.getByRole('button', { name: 'באמצע' }).click();
  await page.getByRole('button', { name: 'שמירה כניחוש שלי' }).click();
  await page.getByRole('heading', { level: 1, name: /הניחושים של 2027/ }).waitFor();
  await page.getByText('מוכן', { exact: true }).waitFor();
  step('planning: built in drawers and saved in the group as my prediction');
}

// Once 2027 changed officially: what was predicted stays, and there is one more to place.
export async function changed(site, page) {
  const { base, step, pill, inMenu } = site;
  const bar = page.getByRole('banner');
  await page.reload();
  await page.getByText('בעבודה: 3 מתוך 4').waitFor();
  assert.equal(await page.getByRole('link', { name: 'פרטי השנה' }).count(), 0);
  await pill(page, 'החברים').click();
  await inMenu(page, /הקבוצה$/).click();
  const people = page.getByRole('region', { name: 'בקבוצה' });
  await people
    .getByRole('listitem')
    .filter({ hasText: 'אורי' })
    .getByText(/עוד לא התחבר/)
    .waitFor();
  assert.equal(await people.getByRole('button', { name: /פעולות/ }).count(), 0);
  step('manage: an open year changed, predictions kept; who has still to join is marked');

  // The English pages call the archive's people by their English names.
  await page.goto(`${base}/2026`);
  await bar.getByRole('button', { name: /החשבון של/ }).click();
  await page.getByRole('button', { name: 'Switch to English' }).last().click();
  await page.getByRole('link', { name: /Matan/ }).first().waitFor();
  step('results: in English, with the English names the group keeps');
}
