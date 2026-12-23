import { countryById } from '../../domain/archive';
import { personNumbers } from '../../domain/studio';
import type { Standing } from '../../domain/scoring';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import styles from './Wide.module.css';

/** On a wide screen, beside the person's name: their first ten against the result, in numbers. */
export function PersonDetails({ score }: { score: Standing }) {
  const { t, language } = useI18n();
  const numbers = personNumbers(score);
  const ten = [...score.rows].sort((a, b) => a.predicted - b.predicted).slice(0, 10);
  return (
    <>
      <ol className={styles.ten} aria-label={t.card.top}>
        {ten.map((r) => (
          <li key={r.country}>
            <b className="num">{r.predicted}</b>
            <span className="visually-hidden">{countryById.get(r.country)?.name[language]}</span>
            <Flag country={countryById.get(r.country)} size="xxl" />
            {r.off === 0 ? (
              <span className="stage-hit">{t.results.hit}</span>
            ) : (
              <small>{t.studio.actual(r.actual)}</small>
            )}
          </li>
        ))}
      </ol>
      <dl className={styles.numbers}>
        {(['exact', 'oneOff', 'top'] as const).map((key) => (
          <div key={key}>
            <dt>{t.studio[key]}</dt>
            <dd className="num">{numbers[key]}</dd>
          </div>
        ))}
        <div>
          <dt>{t.studio.percent}</dt>
          <dd className="num">{numbers.percent}%</dd>
        </div>
      </dl>
    </>
  );
}
