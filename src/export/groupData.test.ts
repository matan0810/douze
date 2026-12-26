import { describe, expect, it } from 'vitest';
import { archive } from '../domain/archive';
import { gameFromEdition } from '../domain/game';
import { STRINGS } from '../i18n/strings';
import { groupData } from './groupData';
import { sheetsOf } from './sheets';
import { xlsx } from './xlsx';

const NOW = new Date('2027-01-02T03:04:05Z');
const games = archive.editions.map((e) => gameFromEdition(e, archive.players));
const all = groupData([{ name: 'החברים', games: games }], 'he', NOW);

describe('what may be taken home of a group', () => {
  it('is every table, prediction and result of the real years, by names', () => {
    const final = all.tables.filter((r) => r.year === 2026 && r.part === 'final');
    expect(final.map((r) => [r.place, r.player, r.points])).toEqual([
      [1, 'מתן', 158],
      [2, 'עדי', 145],
      [3, 'אורי', 139],
    ]);
    expect(all.results.find((r) => r.year === 2026)).toEqual({
      year: 2026,
      part: 'final',
      place: 1,
      country: 'בולגריה',
    });
    const y2026 = all.predictions.filter((p) => p.year === 2026);
    expect(
      y2026.filter((p) => p.part === 'final' && p.player === 'מתן').map((p) => p.place),
    ).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    const semi = y2026.filter((p) => p.part === 'semi-1' && p.player === 'אורי');
    expect(semi.map((p) => p.place)).toEqual([...Array<null>(10).fill(null), 11]);
    expect(new Set(all.tables.map((r) => r.year))).toEqual(new Set(games.map((g) => g.year)));
  });

  it('never tells how a final ended before its ceremony', () => {
    const data = groupData([{ name: 'החברים', games: games, waiting: 2026 }], 'he', NOW);
    const told = [...data.tables, ...data.results].filter((r) => r.year === 2026);
    expect(told.length).toBeGreaterThan(0);
    expect(told.every((r) => r.part === 'semi-1' || r.part === 'semi-2')).toBe(true);
    // Everything of the other years is there.
    const others = (d: typeof data) => d.tables.filter((r) => r.year !== 2026);
    expect(others(data)).toEqual(others(all));
  });

  it('tells the groups apart, and the official results once', () => {
    const two = groupData(
      [
        { name: 'א', games, waiting: 2026 },
        { name: 'ב', games },
      ],
      'he',
      NOW,
    );
    // Watched in one of them, so its end is known here; the table is still that group's own.
    expect(two.results).toHaveLength(all.results.length);
    const finals = two.tables.filter((r) => r.year === 2026 && r.part === 'final');
    expect(new Set(finals.map((r) => r.group))).toEqual(new Set(['ב']));
    expect(two.predictions).toHaveLength(2 * all.predictions.length);
  });

  it('holds names and no ids, of people or of countries', () => {
    const english = JSON.stringify(groupData([{ name: 'Friends', games: games }], 'en', NOW));
    for (const { id } of archive.countries.filter((c) => c.id !== c.name.en))
      expect(english).not.toContain(`"${id}"`);
    for (const { id } of archive.players) expect(english).not.toContain(`"${id}"`);
  });
});

/** The files of a zip that stores them as they are. */
function unzip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer);
  const read = (from: number, length: number) =>
    new TextDecoder().decode(bytes.slice(from, from + length));
  const files = new Map<string, string>();
  for (let at = 0; view.getUint32(at, true) === 0x04034b50;) {
    const size = view.getUint32(at + 18, true);
    const name = view.getUint16(at + 26, true);
    files.set(read(at + 30, name), read(at + 30 + name, size));
    at += 30 + name + size;
  }
  return files;
}

describe('the spreadsheet', () => {
  it('has a full sheet for each table, in each language, right to left in Hebrew', () => {
    for (const t of Object.values(STRINGS)) {
      const sheets = sheetsOf(all, t);
      expect(sheets.map((s) => s.name)).toEqual([
        t.download.tables,
        t.download.predictions,
        t.download.results,
      ]);
      for (const { head, rows } of sheets)
        for (const row of rows) expect(row).toHaveLength(head.length);
    }
    const sheets = sheetsOf(all, STRINGS.he);
    const first = (rtl: boolean) => unzip(xlsx(sheets, rtl)).get('xl/worksheets/sheet1.xml');
    expect(first(true)).toContain('rightToLeft="1"');
    expect(first(false)).not.toContain('rightToLeft');
    expect(first(true)).toContain('state="frozen"');
  });

  it('is a file with one empty table for a group that has nothing yet', () => {
    const none = sheetsOf(groupData([{ name: 'x', games: [] }], 'he', NOW), STRINGS.he);
    expect(none).toHaveLength(1);
    expect(unzip(xlsx(none, true)).size).toBe(6);
  });

  it('keeps what was typed as text: no formula, no markup, no control character', () => {
    const files = unzip(
      xlsx([{ name: 'a/b:c', head: ['h'], rows: [['=1+1'], ['<b> & "x"\u0007'], [3]] }], false),
    );
    const sheet = files.get('xl/worksheets/sheet1.xml');
    expect(sheet).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1</t>');
    expect(sheet).toContain('&lt;b&gt; &amp; &quot;x&quot;<');
    expect(sheet).not.toContain('<f>');
    expect(files.get('xl/workbook.xml')).toContain('name="a b c"');
  });
});
