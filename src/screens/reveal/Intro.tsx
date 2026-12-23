import { countryById } from '../../domain/archive';
import { favourite } from '../../domain/ceremony';
import { scoredPlayers } from '../../domain/stats';
import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { fit } from '../../stage/fit';
import { PlayerBall } from '../../stage/PlayerBall';
import { Flag } from '../../ui/Flag';
import { Token } from '../../ui/Token';
import { useCast } from './cast';
import styles from './Intro.module.css';
import { SHORT } from './sizes';

/** With more than this the names give way to smaller balls, and then the balls to tokens. */
const NAMED = 12;
const BALLS = 24;

/** The opening: everyone who plays, before anything is told. */
export function Intro() {
  const { t, language } = useI18n();
  const { game, name, mark, open } = useCast();
  const short = useMedia(SHORT);
  // In the order of the group: the table's would give the end away.
  const players = scoredPlayers(game);
  const n = players.length;
  const few = n <= 3;
  const size = few ? (short ? 82 : 104) : n > NAMED ? 46 : short ? 50 : 66;
  const across = few ? n : n <= 4 ? 2 : n <= 9 ? 3 : n <= NAMED ? 4 : n <= BALLS ? 6 : 8;
  const top = favourite(game);
  const country = countryById.get(top?.country ?? '');
  const crowd = t.reveal.crowd(n);

  return (
    <>
      <h1
        className={`stage-title ${styles.title}`}
        style={{ fontSize: fit(crowd, short ? 58 : 80) }}
      >
        {crowd}
        <br />
        {t.reveal.oneTitle}
      </h1>
      <ul
        className={styles.people}
        style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}
      >
        {players.map((p) => (
          <li key={p.id}>
            <button type="button" className={styles.one} onClick={() => open(p.id)}>
              {n > BALLS ? (
                <Token mark={mark(p.id)} size="sm" />
              ) : (
                <PlayerBall mark={mark(p.id)} size={size} />
              )}
              <span className={n > NAMED ? 'visually-hidden' : few ? styles.large : styles.name}>
                {name(p.id)}
              </span>
              {few && (
                <span className={styles.pick}>
                  {t.reveal.firstPick}
                  <span className="visually-hidden">
                    {countryById.get(p.order[0] ?? '')?.name[language]}
                  </span>
                  <Flag country={countryById.get(p.order[0] ?? '')} size="xl" />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {n > NAMED && country && top && top.count > 1 && (
        <p className={styles.favourite}>
          <Flag country={country} size="lg" />
          {t.reveal.favourite(top.count, country.name[language])}
        </p>
      )}
    </>
  );
}
