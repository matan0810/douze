import { countryById } from '../../domain/archive';
import type { Game } from '../../domain/game';
import type { Mark } from '../../domain/marks';
import { routeHash } from '../../domain/routes';
import { gameStandings, personKey } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import { Token } from '../../ui/Token';
import styles from './History.module.css';

interface Props {
  finals: readonly Game[];
  /** The final whose ceremony waits: its winner is not told here. */
  waiting: number | undefined;
  mark: (id: string) => Mark;
}

/** Year by year: who won among us, with how much, and the country that won. */
export function Champions({ finals, waiting, mark }: Props) {
  const { t, language } = useI18n();
  return (
    <section aria-labelledby="champions">
      <h2 id="champions" className="section-label">
        {t.history.champions}
      </h2>
      <ul className={styles.years}>
        {finals.map((game) => {
          const waits = game.year === waiting;
          const top = waits ? [] : gameStandings(game).filter((s) => s.rank === 1);
          const people = top.flatMap((s) => game.players.find((p) => p.id === s.player) ?? []);
          const [winner] = waits ? [] : (game.result ?? []);
          const names = people.map((p) => p.name[language]);
          return (
            <li key={game.year}>
              <a
                className={styles.year}
                href={routeHash({ name: 'final', year: game.year, view: 'table' })}
              >
                <span className={`stage-title ${styles.number}`}>{game.year}</span>
                {top[0] ? (
                  <>
                    <span className={styles.tokens}>
                      {people.slice(0, 2).map((p) => (
                        <Token key={p.id} mark={mark(personKey(p))} />
                      ))}
                    </span>
                    <span className={styles.who}>
                      <strong>{names.join(' · ')}</strong>
                      <span>{t.points(top[0].total)}</span>
                    </span>
                  </>
                ) : (
                  <span className={styles.who}>{waits ? t.invite.short : t.history.noResult}</span>
                )}
                {winner && <Flag country={countryById.get(winner)} size="xl" />}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
