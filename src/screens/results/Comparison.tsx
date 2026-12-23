import type { CSSProperties, Ref } from 'react';
import { countryById } from '../../domain/archive';
import type { Mark } from '../../domain/marks';
import type { Standing } from '../../domain/scoring';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import { Token } from '../../ui/Token';
import { closeness } from './closeness';
import styles from './Comparison.module.css';

interface Props {
  result: readonly string[];
  /** Whose predictions stand beside the real order; none when nobody is scored. */
  players: readonly Standing[];
  names: ReadonlyMap<string, string>;
  mark: (id: string) => Mark;
  ref: Ref<HTMLElement>;
}

/** The official order, and beside every country where each of them had put it. */
export function Comparison({ result, players, names, mark, ref }: Props) {
  const { t, language } = useI18n();
  return (
    <section ref={ref} className={styles.section}>
      <table className={styles.table}>
        <caption className={styles.caption}>
          {players.length ? t.results.compare : t.results.official}
        </caption>
        <thead className={players.length ? undefined : 'visually-hidden'}>
          <tr>
            <th scope="col" colSpan={2}>
              <span className="visually-hidden">{t.breakdown.country}</span>
            </th>
            {players.map((p) => (
              <th key={p.player} scope="col" className={styles.cell}>
                <Token mark={mark(p.player)} size="sm" />
                <span className="visually-hidden">{names.get(p.player)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.map((id, i) => (
            <tr key={id}>
              <td className={`${styles.place} num`}>{i + 1}</td>
              <th scope="row" className={styles.country}>
                <span>
                  <Flag country={countryById.get(id)} size="xl" />
                  {countryById.get(id)?.name[language] ?? id}
                </span>
              </th>
              {players.map((p) => {
                const row = p.rows[i];
                if (!row) return <td key={p.player} />;
                const colour = { '--pc': `var(--piece-${mark(p.player).piece})` } as CSSProperties;
                return (
                  <td key={p.player} className={`${styles.cell} num`} style={colour}>
                    {row.off === 0 ? (
                      <span className={`stage-hit ${styles.hit}`}>{t.results.hit}</span>
                    ) : (
                      <span className={styles[closeness(row.off)]}>{row.predicted}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
