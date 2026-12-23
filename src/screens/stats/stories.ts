import { countryById, countryName } from '../../domain/archive';
import type { Game } from '../../domain/game';
import type { Mark } from '../../domain/marks';
import { calls, HOME, twins } from '../../domain/profile';
import { consensus, countryGrid, insights } from '../../domain/stats';
import type { Language, Strings } from '../../i18n/strings';
import type { Show } from '../../stage/look';
import { oneDecimal } from './oneDecimal';

/** One thing the final taught us: what the ball shows, and the words under it. */
export interface Story {
  key: string;
  label: string;
  title: string;
  text: string;
  show: Show;
  /** The country whose places are drawn under the words. */
  country?: string;
  /** The two people it is about. */
  pair?: readonly [string, string];
}

interface Told {
  game: Game;
  names: ReadonlyMap<string, string>;
  mark: (id: string) => Mark;
  t: Strings;
  language: Language;
}

const flag = (country: string): Show => {
  const code = countryById.get(country)?.code;
  return code ? { kind: 'flag', code } : { kind: 'brand' };
};

/** A few names, and how many more there are: a large group is often level. */
function few(ids: readonly string[], { names, t, language }: Told): string {
  const said = ids.slice(0, 2).map((id) => names.get(id) ?? id);
  if (ids.length > 2) said.push(t.stats.more(ids.length - 2));
  return new Intl.ListFormat(language, { type: 'conjunction' }).format(said);
}

/** The stories of a final with a result, the most surprising first. */
export function stories(told: Told): Story[] {
  const { game, names, mark, t, language } = told;
  const found = insights(game);
  if (!found) return [];
  const country = (id: string) => countryName(id, language);
  const about = (key: string, label: string, id: string, text: string): Story => ({
    key,
    label,
    title: country(id),
    text,
    show: flag(id),
    country: id,
  });
  const { surprise, letdown, prophets, winner, crowd, agreed, split } = found;
  const [home] = calls(game, [HOME]);
  const list = [
    about(
      'surprise',
      t.stats.surprise,
      surprise.country,
      t.stats.surpriseText(oneDecimal(surprise.average), surprise.actual),
    ),
    about(
      'letdown',
      t.stats.letdown,
      letdown.country,
      t.stats.surpriseText(oneDecimal(letdown.average), letdown.actual),
    ),
  ];
  if (home)
    list.push(
      about(
        'home',
        t.stats.home,
        HOME,
        t.stats.surpriseText(oneDecimal(consensus(game).average.get(HOME) ?? 0), home.actual),
      ),
    );
  const pairs = twins(game);
  const [near] = pairs;
  // The rest compares people: there is nothing to say about one alone.
  if (!near) return list;
  const [prophet] = prophets.players;
  list.splice(2, 0, {
    key: 'prophet',
    label: t.stats.prophet,
    title: few(prophets.players, told),
    text: t.stats.prophetText(country(winner), prophets.predicted),
    show:
      prophet && prophets.players.length === 1
        ? { kind: 'player', mark: mark(prophet) }
        : flag(winner),
    country: winner,
  });
  list.push(
    about('split', t.stats.split, split.country, t.stats.splitText(split.spread)),
    about('agreed', t.stats.agreed, agreed.country, t.stats.agreedText(agreed.spread)),
    {
      key: 'crowd',
      label: t.stats.crowd,
      title: t.card.rank(crowd.rank),
      text: t.stats.crowdText(crowd.total),
      show: { kind: 'brand' },
    },
  );
  const pair = (key: string, label: string, { a, b, apart }: typeof near, far = false): Story => ({
    key,
    label,
    title: new Intl.ListFormat(language).format([names.get(a) ?? a, names.get(b) ?? b]),
    text: (far ? t.stats.farText : t.stats.twinsText)(oneDecimal(apart)),
    show: { kind: 'brand' },
    pair: [a, b],
  });
  list.push(pair('twins', t.stats.twins, near));
  const last = pairs.at(-1);
  if (last && pairs.length > 1) list.push(pair('far', t.stats.far, last, true));
  return list;
}

/** Any country, once tapped: the same words as a story. */
export function countryStory(id: string, told: Told): Story | undefined {
  const { game, t, language } = told;
  const row = countryGrid(game).find((r) => r.country === id);
  if (!row) return undefined;
  return {
    key: `country:${id}`,
    label: t.card.rank(row.actual),
    title: countryName(id, language),
    text: t.stats.countryText(oneDecimal(row.average), few(row.closest, told)),
    show: flag(id),
    country: id,
  };
}
