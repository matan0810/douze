import type { Game } from './game';
import { careers, gameStandings, personKey, type Career } from './stats';
import type { Bilingual } from './types';

export interface PodiumRow {
  id: string;
  name: Bilingual;
  rank: number;
  titles: number;
  /** The highest place they ever took. */
  highest: number;
  points: number;
  /** The countries that won the finals this player won, the oldest first. */
  won: string[];
}

export interface Podium {
  /** After one final, its points decide; from the second on, the titles do. */
  by: 'points' | 'titles';
  /** Everyone who was ever scored, the first on the podium first. */
  rows: PodiumRow[];
}

/** Who stands on the group's podium, over all its finals with a result; none without one. */
export function podium(games: Iterable<Game>): Podium | undefined {
  const finals = [...games].filter((g) => g.result).sort((a, b) => a.year - b.year);
  const all = careers(finals);
  if (!all.length) return undefined;
  const won = new Map<string, string[]>();
  for (const game of finals) {
    const [country] = game.result ?? [];
    const names = new Map(game.players.map((p) => [p.id, personKey(p)]));
    for (const s of gameStandings(game)) {
      const key = names.get(s.player);
      if (s.rank === 1 && country && key) won.set(key, [...(won.get(key) ?? []), country]);
    }
  }
  const level = (a: Career, b: Career) =>
    a.titles === b.titles && a.average === b.average && a.points === b.points;
  return {
    by: finals.filter((g) => gameStandings(g).length).length > 1 ? 'titles' : 'points',
    rows: all.map((c) => ({
      id: c.key,
      name: c.name,
      // Players level in everything share the place.
      rank: all.findIndex((other) => level(other, c)) + 1,
      titles: c.titles,
      highest: c.highest,
      points: c.points,
      won: won.get(c.key) ?? [],
    })),
  };
}
