import type { Mark } from '../../domain/marks';
import { routeHash } from '../../domain/routes';
import type { Standing } from '../../domain/scoring';
import { useI18n } from '../../i18n/context';
import { fit } from '../../stage/fit';
import { Token } from '../../ui/Token';
import styles from './Standings.module.css';

/** What the points beside the name leave it, and the letters after which it takes two lines. */
const BESIDE_POINTS = 0.6;
const ONE_LINE = 14;

interface Props {
  year: number;
  table: readonly Standing[];
  me: string | undefined;
  names: ReadonlyMap<string, string>;
  mark: (id: string) => Mark;
}

/** The champion's name and points under their ball, my place, and everyone else in a row. */
export function Standings({ year, table, me, names, mark }: Props) {
  const { t, language } = useI18n();
  const name = (s: Standing) => names.get(s.player) ?? s.player;
  const href = (s: Standing) => routeHash({ name: 'player', year, id: s.player });
  const first = table.filter((s) => s.rank === 1);
  const [champion] = first;
  const mine = table.find((s) => s.player === me);
  if (!champion) return null;
  const title = new Intl.ListFormat(language, { type: 'conjunction' }).format(first.map(name));
  const heading = (
    <h1
      className={`stage-title ${styles.name}`}
      style={{ fontSize: fit(title.slice(0, ONE_LINE), 138, BESIDE_POINTS) }}
    >
      {title}
    </h1>
  );

  return (
    <section className={styles.standings}>
      <p className={styles.over}>{t.results.champion(year)}</p>
      <div className={styles.first}>
        {first.length === 1 ? (
          <a href={href(champion)} className={styles.champion}>
            {heading}
            <span className={`${styles.points} num`}>{champion.total}</span>
          </a>
        ) : (
          <>
            {heading}
            <span className={`${styles.points} num`}>{champion.total}</span>
          </>
        )}
      </div>
      {mine && mine.rank > 3 && (
        <p className={styles.mine}>{t.results.myPlace(mine.rank, table.length, mine.total)}</p>
      )}
      {table.length > 1 && (
        <ol className={styles.row} aria-label={t.results.players}>
          {table.slice(first.length === 1 ? 1 : 0).map((s) => (
            <li key={s.player}>
              <a href={href(s)} className={styles.player}>
                <Token mark={mark(s.player)} />
                <strong className={styles.who}>{name(s)}</strong>
                <span className="num">
                  {s.rank} · {s.total}
                </span>
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
