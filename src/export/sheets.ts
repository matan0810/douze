import type { Strings } from '../i18n/strings';
import type { GroupData, Part } from './groupData';
import type { Sheet } from './xlsx';

/** The data as tables, one a sheet; one with nothing in it is left out. */
export function sheetsOf(data: GroupData, t: Strings): Sheet[] {
  const c = t.download.columns;
  const parts: Record<Part, string> = {
    final: t.stage.final,
    'semi-1': t.stage.semi(1),
    'semi-2': t.stage.semi(2),
    season: t.stage.season,
  };
  const tables: Sheet = {
    name: t.download.tables,
    head: [c.group, c.year, c.part, c.place, c.player, c.points],
    rows: data.tables.map((r) => [r.group, r.year, parts[r.part], r.place, r.player, r.points]),
  };
  const all: Sheet[] = [
    tables,
    {
      name: t.download.predictions,
      head: [c.group, c.year, c.part, c.player, c.place, c.country, c.joker],
      rows: data.predictions.map((p) => [
        p.group,
        p.year,
        parts[p.part],
        p.player,
        p.place ?? t.download.through,
        p.country,
        p.joker ? c.joker : null,
      ]),
    },
    {
      name: t.download.results,
      head: [c.year, c.part, c.place, c.country],
      rows: data.results.map((r) => [
        r.year,
        parts[r.part],
        r.place ?? t.download.through,
        r.country,
      ]),
    },
  ];
  const full = all.filter((sheet) => sheet.rows.length > 0);
  // A workbook has at least one sheet.
  return full.length ? full : [tables];
}
