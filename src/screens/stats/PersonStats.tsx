import { useState, type ReactNode } from 'react';
import { countryById, countryName } from '../../domain/archive';
import type { Game, GamePlayer } from '../../domain/game';
import type { Mark } from '../../domain/marks';
import { profiles, topSize } from '../../domain/profile';
import { duelsOf } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { PlayerBall } from '../../stage/PlayerBall';
import { Flag } from '../../ui/Flag';
import { PeopleRow } from '../../ui/PeopleRow';
import { pieceColour } from '../../ui/pieceColour';
import { Duels } from './Duels';
import { oneDecimal } from './oneDecimal';
import styles from './Person.module.css';

interface Props {
  game: Game;
  people: readonly GamePlayer[];
  me: string | undefined;
  names: ReadonlyMap<string, string>;
  mark: (id: string) => Mark;
}

/** What a prediction says about whoever made it, one person at a time, and them against each. */
export function PersonStats({ game, people, me, names, mark }: Props) {
  const { t, language } = useI18n();
  const [chosen, setChosen] = useState<string>();
  const all = profiles(game);
  const found = all.find((p) => p.player === (chosen ?? me)) ?? all[0];
  const order = people.find((p) => p.id === found?.player)?.order;
  if (!found || !order) return null;
  const { player, miss, bold, halves } = found;
  const name = names.get(player) ?? player;
  const size = topSize(game.finalists.length);
  const theirs = new Set(order.slice(0, size));
  const country = (id: string) => countryName(id, language);
  const fact = (label: string, id: string, text: ReactNode) => (
    <div className={styles.fact}>
      <Flag country={countryById.get(id)} size="xxl" />
      <div>
        <dt>{label}</dt>
        <dd>
          <strong>{country(id)}</strong>
          <span>{text}</span>
        </dd>
      </div>
    </div>
  );
  return (
    <section aria-labelledby="person">
      <h2 id="person" className="section-label">
        {t.stats.profiles}
      </h2>
      {people.length > 1 && (
        <PeopleRow
          label={t.stats.whose}
          people={all.map((p) => ({
            id: p.player,
            name: names.get(p.player) ?? p.player,
            mark: mark(p.player),
          }))}
          chosen={player}
          onChoose={setChosen}
        />
      )}
      <div className={styles.panel} style={pieceColour(mark(player).piece)}>
        <div className={styles.head}>
          <PlayerBall key={player} mark={mark(player)} size={84} />
          <div>
            <h3 className={`stage-title ${styles.name}`}>{name}</h3>
            <p>
              {t.stats.topTen} <b>{t.stats.topTenText(found.topTen, size)}</b>
            </p>
          </div>
        </div>
        {/* The real first ten, lit where theirs had them too. */}
        <ul className={styles.ten} aria-hidden="true">
          {(game.result ?? []).slice(0, size).map((id) => (
            <li key={id} className={theirs.has(id) ? undefined : styles.dim}>
              <Flag country={countryById.get(id)} size="lg" />
            </li>
          ))}
        </ul>
        <dl className={styles.facts}>
          {fact(t.stats.miss, miss.country, t.stats.missText(miss.predicted, miss.actual))}
          {bold &&
            fact(
              t.stats.bold,
              bold.country,
              t.stats.boldText(bold.predicted, oneDecimal(bold.average), bold.actual),
            )}
          <div className={styles.halves}>
            <dt>{t.stats.halves}</dt>
            <dd>
              <span>
                <b className="num">{oneDecimal(halves.top)}</b> {t.stats.atTop}
              </span>
              <span>
                <b className="num">{oneDecimal(halves.bottom)}</b> {t.stats.atBottom}
              </span>
            </dd>
          </div>
        </dl>
        <Duels duels={duelsOf(game, player)} name={name} names={names} mark={mark} />
      </div>
    </section>
  );
}
