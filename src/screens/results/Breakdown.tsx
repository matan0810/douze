import { countryById } from '../../domain/archive';
import type { Standing } from '../../domain/scoring';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import { Icon } from '../../ui/Icon';
import styles from './Breakdown.module.css';
import { closeness } from './closeness';

/** Where a player's points came from: every country, its place, their place and the points. */
export function Breakdown({ score }: { score: Standing }) {
  const { t, language } = useI18n();
  const sums = [
    { label: t.breakdown.exactHits, value: score.exact, tone: styles.good },
    {
      label: t.breakdown.bonus,
      value: score.rows.reduce((sum, r) => sum + r.bonus, 0),
      tone: styles.near,
    },
    {
      label: t.breakdown.base,
      value: score.rows.reduce((sum, r) => sum + r.base, 0),
      tone: styles.lilac,
    },
  ];
  return (
    <>
      <div className={styles.stats}>
        {sums.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <div className={`${styles.value} ${stat.tone} num`}>{stat.value}</div>
            <div className={styles.label}>{stat.label}</div>
          </div>
        ))}
      </div>
      <ul className={styles.legend}>
        <li>
          <i className={styles.exact} />
          {t.breakdown.legendExact}
        </li>
        <li>
          <i className={styles.near} />
          {t.breakdown.legendNear}
        </li>
        <li>
          <i className={styles.off} />
          {t.breakdown.legendOff}
        </li>
        <li>
          <i className={styles.far} />
          {t.breakdown.legendFar}
        </li>
      </ul>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>#</th>
            <th className={styles.countryCell}>{t.breakdown.country}</th>
            <th>{t.breakdown.actual}</th>
            <th>{t.breakdown.predicted}</th>
            <th className={styles.end}>{t.breakdown.points}</th>
          </tr>
        </thead>
        <tbody>
          {score.rows.map((row, i) => {
            const tone = closeness(row.off);
            return (
              <tr key={row.country} className={`${styles.row} ${styles[`${tone}Row`]}`}>
                <td className={styles.index}>{i + 1}</td>
                <td className={styles.countryCell}>
                  <span className={styles.country}>
                    <Flag country={countryById.get(row.country)} size="sm" />
                    {countryById.get(row.country)?.name[language]}
                  </span>
                </td>
                <td className="num">{row.actual}</td>
                <td className={`${styles[tone]} num`}>{row.predicted}</td>
                <td className={styles.end}>
                  <span className={`${styles.points} ${styles[`${tone}Points`]} num`}>
                    {row.points}
                  </span>
                  {row.joker && (
                    <span className={styles.joker} title={t.settings.joker}>
                      <Icon name="joker" size={12} />
                      ×2
                    </span>
                  )}
                  {row.bonus > 0 && (
                    <span className={styles.bonus}>
                      <bdi>+{row.bonus}</bdi>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
