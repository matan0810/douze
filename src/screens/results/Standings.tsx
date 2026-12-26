import type { ReactNode } from 'react';
import type { Mark } from '../../domain/marks';
import { useI18n } from '../../i18n/context';
import { fit } from '../../stage/fit';
import { Token } from '../../ui/Token';
import styles from './Standings.module.css';

/** What the points beside the name leave it, and the letters after which it takes two lines. */
const BESIDE_POINTS = 0.6;
const ONE_LINE = 14;

export interface Placed {
  player: string;
  rank: number;
  total: number;
}

interface Props<T extends Placed> {
  /** What they are first in. */
  over: string;
  table: readonly T[];
  names: ReadonlyMap<string, string>;
  mark: (id: string) => Mark;
  /** Under the first one, such as my own place. */
  note?: ReactNode;
  /** After everyone: what the table is worth. */
  foot?: ReactNode;
  /** What stands under a name in the row, beside the place; the points unless said. */
  small?: (row: T) => ReactNode;
  /** A player's page, or what a tap on them does; without either they are only shown. */
  href?: (id: string) => string;
  onOpen?: (id: string) => void;
}

/** The first one's name and points under their ball, and everyone else in a row. */
export function Standings<T extends Placed>(props: Props<T>) {
  const { over, table, names, mark, note, foot, small, href, onOpen } = props;
  const { t, language } = useI18n();
  const name = (s: Placed) => names.get(s.player) ?? s.player;
  const first = table.filter((s) => s.rank === 1);
  const [champion] = first;
  if (!champion) return null;
  const title = new Intl.ListFormat(language, { type: 'conjunction' }).format(first.map(name));
  const one = first.length === 1;
  const way = (id: string) => (href ? { href: href(id) } : onOpen && { onOpen: () => onOpen(id) });

  return (
    <section className={styles.standings}>
      <p className={styles.over}>{over}</p>
      <div className={styles.first}>
        <Way {...(one && way(champion.player))} className={styles.champion}>
          <h1
            className={`stage-title ${styles.name}`}
            style={{ fontSize: fit(title.slice(0, ONE_LINE), 138, BESIDE_POINTS) }}
          >
            {title}
          </h1>
          <span className={`${styles.points} num`}>{champion.total}</span>
        </Way>
      </div>
      {note && <p className={styles.mine}>{note}</p>}
      {table.length > 1 && (
        <ol className={styles.row} aria-label={t.results.players}>
          {table.slice(one ? 1 : 0).map((s) => (
            <li key={s.player}>
              <Way {...way(s.player)} className={styles.player}>
                <Token mark={mark(s.player)} />
                <strong className={styles.who}>{name(s)}</strong>
                <span className="num">
                  {s.rank} · {small ? small(s) : s.total}
                </span>
              </Way>
            </li>
          ))}
        </ol>
      )}
      {foot && <p className={styles.foot}>{foot}</p>}
    </section>
  );
}

interface WayProps {
  href?: string;
  onOpen?: () => void;
  className: string | undefined;
  children: ReactNode;
}

/** A link, a button, or neither: the same box each time. */
function Way({ href, onOpen, className, children }: WayProps) {
  if (href)
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  if (onOpen)
    return (
      <button type="button" className={className} onClick={onOpen}>
        {children}
      </button>
    );
  return <div className={className}>{children}</div>;
}
