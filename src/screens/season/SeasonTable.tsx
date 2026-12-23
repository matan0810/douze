import type { Mark } from '../../domain/marks';
import type { SeasonRow } from '../../domain/season';
import { useI18n } from '../../i18n/context';
import { Token } from '../../ui/Token';
import styles from './SeasonTable.module.css';

interface Props {
  table: readonly SeasonRow[];
  semis: number;
  names: ReadonlyMap<string, string>;
  mark: (id: string) => Mark;
}

const cell = (n: number | null) => (n === null ? '–' : String(n));

/** Where everyone's season points came from: the final, each semi, and a perfect semi's bonus. */
export function SeasonTable({ table, semis, names, mark }: Props) {
  const { t } = useI18n();
  return (
    <section aria-labelledby="season">
      <h2 id="season" className="section-label">
        {t.season.parts}
      </h2>
      <p className={styles.hint}>{t.season.lead}</p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col" className={styles.player}>
              <span className="visually-hidden">{t.season.player}</span>
            </th>
            <th scope="col">{t.season.final}</th>
            {Array.from({ length: semis }, (_, i) => (
              <th scope="col" key={i}>
                {t.season.semi(i + 1)}
              </th>
            ))}
            <th scope="col">{t.season.bonus}</th>
            <th scope="col">{t.season.total}</th>
          </tr>
        </thead>
        <tbody>
          {table.map((r) => (
            <tr key={r.player}>
              <th scope="row" className={styles.player}>
                <span>
                  <Token mark={mark(r.player)} size="sm" />
                  <span>{names.get(r.player) ?? r.player}</span>
                </span>
              </th>
              <td className="num">{cell(r.final)}</td>
              {r.semis.map((s, j) => (
                <td className="num" key={j}>
                  {cell(s)}
                </td>
              ))}
              <td className="num">
                {r.bonus ? (
                  <span className="stage-hit">
                    <bdi>+{r.bonus}</bdi>
                  </span>
                ) : (
                  '–'
                )}
              </td>
              <td className={`${styles.total} num`}>{r.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
