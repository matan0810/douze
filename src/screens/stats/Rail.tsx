import type { CSSProperties } from 'react';
import { lanes } from '../../domain/lanes';
import type { Mark } from '../../domain/marks';
import { useI18n } from '../../i18n/context';
import styles from './Rail.module.css';

interface Props {
  /** How many places there are. */
  size: number;
  /** Where the country finished. */
  actual: number;
  people: readonly { id: string; name: string; mark: Mark; place: number }[];
  me: string | undefined;
}

/** Up to this many, each is wide enough for an initial; a larger group is drawn finer. */
const NAMED = 12;

/** One country on the line of places: everyone where they had put it, and where it finished. */
export function Rail({ size, actual, people, me }: Props) {
  const { t } = useI18n();
  const gap = people.length > NAMED ? 1 : 2;
  const lane = lanes(
    people.map((p) => p.place),
    gap,
  );
  const line = {
    '--n': size,
    '--gap': gap,
    '--lanes': Math.max(0, ...lane) + 1,
  } as CSSProperties;
  return (
    <div className={styles.rail}>
      <div className={styles.line} style={line}>
        <span className={styles.real} style={{ '--at': actual } as CSSProperties}>
          <b className="num">
            <span className="visually-hidden">{t.stats.finished} </span>
            {actual}
          </b>
        </span>
        <ul aria-label={t.stats.where}>
          {people.map(({ id, name, mark, place }, i) => {
            const look = {
              '--at': place,
              '--lane': lane[i] ?? 0,
              '--first': `var(--piece-${mark.piece})`,
              '--second': `var(--piece-${mark.second ?? mark.piece})`,
            } as CSSProperties;
            return (
              <li
                key={id}
                className={id === me ? `${styles.dot} ${styles.me}` : styles.dot}
                style={look}
                title={`${name}: ${place}`}
              >
                {gap > 1 && <span aria-hidden="true">{mark.initial.charAt(0)}</span>}
                <span className="visually-hidden">{`${name}: ${place}`}</span>
              </li>
            );
          })}
        </ul>
        <span aria-hidden="true">
          {actual > 2 && <span className={`${styles.end} num`}>1</span>}
          {actual < size - 1 && <span className={`${styles.end} ${styles.last} num`}>{size}</span>}
        </span>
      </div>
    </div>
  );
}
