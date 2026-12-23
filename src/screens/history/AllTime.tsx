import type { Mark } from '../../domain/marks';
import type { Career } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { Token } from '../../ui/Token';
import styles from './History.module.css';

/** Everyone across all the finals: titles first, and what stands behind them. */
export function AllTime({ all, mark }: { all: readonly Career[]; mark: (id: string) => Mark }) {
  const { t, language } = useI18n();
  if (!all.length) return null;
  return (
    <section aria-labelledby="all-time">
      <h2 id="all-time" className="section-label">
        {t.history.allTime}
      </h2>
      <p className={styles.hint}>{t.history.allTimeHint}</p>
      <ol className={styles.careers}>
        {all.map((c, i) => (
          <li key={c.key}>
            <span className={`${styles.place} num`}>{i + 1}</span>
            <Token mark={mark(c.key)} />
            <span className={styles.who}>
              <strong>{c.name[language]}</strong>
              <span className={styles.facts}>
                <span>{t.history.finalsOf(c.finals)}</span>
                {c.podiums > 0 && <span>{t.history.podiumsOf(c.podiums)}</span>}
                <span>{t.history.bestIn(c.best.total, c.best.year)}</span>
              </span>
            </span>
            <span className={styles.share}>
              <b className="num">{Math.round(c.average * 100)}%</b>
              <span>{t.history.average}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
