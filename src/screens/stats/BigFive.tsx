import { countryById, countryName } from '../../domain/archive';
import type { Game } from '../../domain/game';
import { BIG_FIVE } from '../../domain/profile';
import { countryGrid } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import { oneDecimal } from './oneDecimal';
import styles from './Stats.module.css';

/** The countries in the final without a semi: our average place for each, and the real one. */
export function BigFive({ game, onChoose }: { game: Game; onChoose: (country: string) => void }) {
  const { t, language } = useI18n();
  const host = game.hostCountry;
  const rows = countryGrid(game).filter(
    ({ country }) => country === host || BIG_FIVE.some((id) => id === country),
  );
  if (!rows.length) return null;
  return (
    <section aria-labelledby="big-five">
      <h2 id="big-five" className="section-label">
        {t.stats.bigFive}
      </h2>
      <p className={styles.hint}>{t.stats.bigFiveHint}</p>
      <ul className={styles.rows}>
        {rows.map(({ country, actual, average }) => (
          <li key={country}>
            <button type="button" className={styles.line} onClick={() => onChoose(country)}>
              <Flag country={countryById.get(country)} size="xl" />
              <strong>{countryName(country, language)}</strong>
              {country === host && <span className={styles.tag}>{t.stats.hostTag}</span>}
              <span className={styles.ours}>{t.stats.average(oneDecimal(average))}</span>
              <b className="num">
                <span className="visually-hidden">{t.stats.finished} </span>
                {actual}
              </b>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
