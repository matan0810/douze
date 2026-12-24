import type { Game, GamePlayer } from './game';
import { isComplete, scorePrediction, standings, type Standing } from './scoring';
import type { Bilingual } from './types';

/** The players whose prediction is complete: the only ones scored. */
export function scoredPlayers(game: Game): GamePlayer[] {
  return game.players.filter((p) => isComplete(p.order, game.finalists));
}

/** A game's players as the scoring rule takes them: their joker only in a year with jokers. */
export function scoringEntries(game: Game) {
  return scoredPlayers(game).map((p) => ({
    player: p.id,
    order: p.order,
    ...(game.options.joker && p.joker ? { joker: p.joker } : {}),
  }));
}

export function gameStandings(game: Game): Standing[] {
  return game.result
    ? standings(scoringEntries(game), game.result, game.finalists, game.options.joker)
    : [];
}

/**
 * The group's average place for every finalist, and the order those averages make: the
 * prediction of "all of us together". Ties keep the order of the field.
 */
export function consensus(game: Game) {
  const players = scoredPlayers(game);
  const average = new Map(
    game.finalists.map((id) => [
      id,
      players.length
        ? players.reduce((sum, p) => sum + p.order.indexOf(id) + 1, 0) / players.length
        : 0,
    ]),
  );
  const order = [...game.finalists].sort((a, b) => (average.get(a) ?? 0) - (average.get(b) ?? 0));
  return { average, order };
}

export interface Insights {
  /** The country that did best against what we expected. */
  surprise: { country: string; average: number; actual: number };
  /** The one that did worst against it. */
  letdown: { country: string; average: number; actual: number };
  /** Our average prediction, scored, and the place it would have taken in the table. */
  crowd: { total: number; rank: number };
  /** The country that won. */
  winner: string;
  /** Who placed the winner closest to first (all of them, if level). */
  prophets: { players: string[]; predicted: number };
  /** The country we agreed on most (smallest spread of predicted places). */
  agreed: { country: string; spread: number };
  /** The one we disagreed on most. */
  split: { country: string; spread: number };
}

/** What a final taught us. Needs the result and at least one complete prediction. */
export function insights(game: Game): Insights | undefined {
  const players = scoredPlayers(game);
  const result = game.result;
  const winner = result?.[0];
  if (!result || !winner || !players.length) return undefined;
  const { average, order } = consensus(game);
  const gaps = result.map((country, i) => ({
    country,
    average: average.get(country) ?? 0,
    actual: i + 1,
  }));
  const gap = (g: { average: number; actual: number }) => g.average - g.actual;
  const pick = (better: (a: number, b: number) => boolean) =>
    gaps.reduce((best, g) => (better(gap(g), gap(best)) ? g : best));
  const crowd = scorePrediction('crowd', order, result).total;
  const table = gameStandings(game);
  const rank = 1 + table.filter((s) => s.total > crowd).length;
  const winnerPlaces = players.map((p) => ({ id: p.id, place: p.order.indexOf(winner) + 1 }));
  const closest = Math.min(...winnerPlaces.map((w) => w.place));
  const spreads = result.map((country) => {
    const places = players.map((p) => p.order.indexOf(country) + 1);
    return { country, spread: Math.max(...places) - Math.min(...places) };
  });
  return {
    surprise: pick((a, b) => a > b),
    letdown: pick((a, b) => a < b),
    crowd: { total: crowd, rank },
    winner,
    prophets: {
      players: winnerPlaces.filter((w) => w.place === closest).map((w) => w.id),
      predicted: closest,
    },
    agreed: spreads.reduce((best, s) => (s.spread < best.spread ? s : best)),
    split: spreads.reduce((best, s) => (s.spread > best.spread ? s : best)),
  };
}

export interface GridRow {
  country: string;
  actual: number;
  average: number;
  /** Each scored player's predicted place, in the order of `scoredPlayers`. */
  predicted: number[];
  /** Our average place less the real one: above zero, it did better than we thought. */
  surprise: number;
  /** Who put it nearest its real place (all of them, if level). */
  closest: string[];
}

/** Country by country: where each of us put it, against where it finished. */
export function countryGrid(game: Game): GridRow[] {
  const players = scoredPlayers(game);
  const { average } = consensus(game);
  return (game.result ?? []).map((country, i) => {
    const predicted = players.map((p) => p.order.indexOf(country) + 1);
    const off = predicted.map((place) => Math.abs(place - (i + 1)));
    const nearest = Math.min(...off);
    return {
      country,
      actual: i + 1,
      average: average.get(country) ?? 0,
      predicted,
      surprise: (average.get(country) ?? 0) - (i + 1),
      closest: players.filter((_, k) => off[k] === nearest).map((p) => p.id),
    };
  });
}

export interface Duel {
  a: string;
  b: string;
  /** Countries where a's prediction was closer, b's was, and both equally close. */
  aCloser: number;
  bCloser: number;
  even: number;
}

/** One scored player against each of the others, in table order: who was closer, by country. */
export function duelsOf(game: Game, player: string): Duel[] {
  const result = game.result;
  const byId = new Map(scoredPlayers(game).map((p) => [p.id, p]));
  const own = byId.get(player);
  if (!result || !own) return [];
  return gameStandings(game).flatMap(({ player: b }) => {
    const other = byId.get(b);
    if (!other || b === player) return [];
    const duel = { a: player, b, aCloser: 0, bCloser: 0, even: 0 };
    result.forEach((country, place) => {
      const offA = Math.abs(own.order.indexOf(country) - place);
      const offB = Math.abs(other.order.indexOf(country) - place);
      if (offA < offB) duel.aCloser++;
      else if (offB < offA) duel.bCloser++;
      else duel.even++;
    });
    return [duel];
  });
}

export interface Career {
  /** The player's id, or their name for players added on a device. */
  key: string;
  name: Bilingual;
  finals: number;
  titles: number;
  podiums: number;
  /** The highest place they ever took. */
  highest: number;
  points: number;
  /** Average share of the maximum, 0 to 1. */
  average: number;
  best: { year: number; total: number; share: number };
}

/**
 * Every player across every final with a result. The same person is recognised by id;
 * players added on a device have no id of the archive, so their name joins them.
 */
export function careers(games: readonly Game[]): Career[] {
  const all = new Map<string, Career>();
  for (const game of games) {
    const byId = new Map(game.players.map((p) => [p.id, p]));
    for (const s of gameStandings(game)) {
      const player = byId.get(s.player);
      if (!player) continue;
      const key = personKey(player);
      const known = all.get(key);
      const entry: Career = known ?? {
        key,
        name: player.name,
        finals: 0,
        titles: 0,
        podiums: 0,
        highest: s.rank,
        points: 0,
        average: 0,
        best: { year: game.year, total: s.total, share: s.share },
      };
      entry.average = (entry.average * entry.finals + s.share) / (entry.finals + 1);
      entry.finals++;
      entry.points += s.total;
      entry.highest = Math.min(entry.highest, s.rank);
      if (s.rank === 1) entry.titles++;
      if (s.rank <= 3) entry.podiums++;
      if (s.share > entry.best.share)
        entry.best = { year: game.year, total: s.total, share: s.share };
      all.set(key, entry);
    }
  }
  return [...all.values()].sort(
    (a, b) => b.titles - a.titles || b.average - a.average || b.points - a.points,
  );
}

/** The same person across finals: the archive's id, or the name of one added on a device. */
export function personKey(player: Pick<GamePlayer, 'id' | 'name'>): string {
  return /^p[0-9a-z]+(-\d+)?$/.test(player.id) ? `name:${player.name.he}` : player.id;
}

export interface Rivalry {
  a: { key: string; name: Bilingual };
  b: { key: string; name: Bilingual };
  /** Finals where a finished above b, b above a, and level. */
  aWins: number;
  bWins: number;
  level: number;
}

/**
 * Every pair of people across every final both were scored in: who finished above whom.
 * The pair with more finals together comes first; within a pair, the one ahead is `a`.
 */
export function rivalries(games: readonly Game[]): Rivalry[] {
  const pairs = new Map<string, Rivalry>();
  for (const game of games) {
    const table = gameStandings(game);
    const people = table.flatMap((s) => {
      const player = game.players.find((p) => p.id === s.player);
      return player ? [{ key: personKey(player), name: player.name, rank: s.rank }] : [];
    });
    people.forEach((x, i) =>
      people.slice(i + 1).forEach((y) => {
        const [a, b] = x.key < y.key ? [x, y] : [y, x];
        const id = `${a.key}|${b.key}`;
        const pair = pairs.get(id) ?? {
          a: { key: a.key, name: a.name },
          b: { key: b.key, name: b.name },
          aWins: 0,
          bWins: 0,
          level: 0,
        };
        if (a.rank < b.rank) pair.aWins++;
        else if (b.rank < a.rank) pair.bWins++;
        else pair.level++;
        pairs.set(id, pair);
      }),
    );
  }
  const finals = (r: Rivalry) => r.aWins + r.bWins + r.level;
  return [...pairs.values()]
    .map((r) =>
      r.bWins > r.aWins ? { a: r.b, b: r.a, aWins: r.bWins, bWins: r.aWins, level: r.level } : r,
    )
    .sort((x, y) => finals(y) - finals(x) || y.aWins - y.bWins - (x.aWins - x.bWins));
}

/** One person's rivalries, with them as `a` in each. */
export function rivalriesOf(games: readonly Game[], key: string): Rivalry[] {
  return rivalries(games).flatMap((r) => {
    if (r.a.key === key) return [r];
    if (r.b.key !== key) return [];
    return [{ a: r.b, b: r.a, aWins: r.bWins, bWins: r.aWins, level: r.level }];
  });
}
