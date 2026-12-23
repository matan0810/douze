import { countryById, countryName } from '../../domain/archive';
import type { Game } from '../../domain/game';
import { countryGrid } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import { signed } from './oneDecimal';
import styles from './Stats.module.css';

interface Props {
  game: Game;
  chosen: string | undefined;
  onChoose: (country: string) => void;
}

/** Every country in the order it finished, and how much it surprised us: a tap puts it on the ball. */
export function CountryWall({ game, chosen, onChoose }: Props) {
  const { t, language } = useI18n();
  return (
    <section aria-labelledby="wall">
      <h2 id="wall" className="section-label">
        {t.stats.grid}
      </h2>
      <p className={styles.hint}>{t.stats.gridHint}</p>
      <ol className={styles.wall}>
        {countryGrid(game).map(({ country, actual, surprise }) => (
          <li key={country}>
            <button
              type="button"
              className={country === chosen ? `${styles.brick} ${styles.lit}` : styles.brick}
              aria-pressed={country === chosen}
              onClick={() => onChoose(country)}
            >
              <span className={`${styles.place} num`}>{actual}</span>
              <Flag country={countryById.get(country)} size="xxl" />
              <span className="visually-hidden">{countryName(country, language)}</span>
              <bdi
                className={`${surprise >= 1 ? styles.up : surprise <= -1 ? styles.down : styles.same} num`}
              >
                {signed(surprise)}
              </bdi>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
