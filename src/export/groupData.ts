import type { Game } from '../domain/game';
import { countryName } from '../domain/archive';
import { seasonStandings } from '../domain/season';
import { semiStandings } from '../domain/semis';
import { gameStandings } from '../domain/stats';
import type { Language } from '../i18n/strings';

/** The part of a year a line is about; `season` adds the others up. */
export type Part = 'final' | 'semi-1' | 'semi-2' | 'season';

/**
 * What someone may take home of a group: only what the site shows them now, by names. One shape
 * for both files: the JSON is this, and the spreadsheet is its tables (`sheets.ts`).
 */
export interface GroupData {
  app: 'douze';
  /** Of this shape. */
  version: 1;
  downloadedAt: string;
  group: string;
  tables: { year: number; part: Part; place: number; player: string; points: number }[];
  /** `place` is null among the ten of a semi, and 11 for the eleventh. */
  predictions: {
    year: number;
    part: Part;
    player: string;
    place: number | null;
    country: string;
    joker: boolean;
  }[];
  /** The official ones; `place` is null for the countries that came through a semi. */
  results: { year: number; part: Part; place: number | null; country: string }[];
}

const SEMIS = ['semi-1', 'semi-2'] as const;
const ELEVENTH = 11;

/**
 * `waiting` is the year whose ceremony was not watched here yet: how its final ended, and the
 * season it decides, stay out, as they do on every screen.
 */
export function groupData(
  group: string,
  games: readonly Game[],
  waiting: number | undefined,
  language: Language,
  now: Date,
): GroupData {
  const country = (id: string) => countryName(id, language);
  const data: GroupData = {
    app: 'douze',
    version: 1,
    downloadedAt: now.toISOString(),
    group,
    tables: [],
    predictions: [],
    results: [],
  };
  for (const game of [...games].sort((a, b) => b.year - a.year)) {
    const { year } = game;
    const secret = year === waiting;
    const names = new Map(game.players.map((p) => [p.id, p.name[language]]));
    const name = (id: string) => names.get(id) ?? id;
    const table = (
      part: Part,
      rows: readonly { rank: number; player: string; points: number }[],
    ) => {
      for (const { rank, player, points } of rows)
        data.tables.push({ year, part, place: rank, player: name(player), points });
    };
    if (!secret) {
      const total = <T extends { total: number }>(row: T) => ({ ...row, points: row.total });
      table('final', gameStandings(game).map(total));
      if (game.result && game.options.season && game.semis.length)
        table('season', seasonStandings(game).map(total));
      game.result?.forEach((id, i) =>
        data.results.push({ year, part: 'final', place: i + 1, country: country(id) }),
      );
    }
    for (const { id, order, joker } of game.players)
      order.forEach((c, i) =>
        data.predictions.push({
          year,
          part: 'final',
          player: name(id),
          place: i + 1,
          country: country(c),
          joker: game.options.joker && c === joker,
        }),
      );
    game.semis.forEach((semi, i) => {
      const part = SEMIS[i];
      if (!part) return;
      table(part, semiStandings(semi));
      for (const id of semi.qualifiers ?? [])
        data.results.push({ year, part, place: null, country: country(id) });
      for (const { player, picks, reserve } of semi.predictions)
        for (const c of reserve ? [...picks, reserve] : picks)
          data.predictions.push({
            year,
            part,
            player: name(player),
            place: c === reserve ? ELEVENTH : null,
            country: country(c),
            joker: false,
          });
    });
  }
  return data;
}
