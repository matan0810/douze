import { useState } from 'react';
import type { Mark } from '../../domain/marks';
import type { Duel } from '../../domain/stats';
import { useI18n } from '../../i18n/context';
import { pieceColour } from '../../ui/pieceColour';
import { Token } from '../../ui/Token';
import styles from './Person.module.css';

interface Props {
  duels: readonly Duel[];
  /** Whose duels they are. */
  name: string;
  names: ReadonlyMap<string, string>;
  mark: (id: string) => Mark;
}

/** As many as are read at a glance; the rest of a large group is a tap away. */
const SHOWN = 5;

/** One person against each of the others: in how many countries each was closer. */
export function Duels({ duels, name, names, mark }: Props) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  if (!duels.length) return null;
  return (
    <div className={styles.duels}>
      <h4>{t.stats.duels}</h4>
      <p>{t.stats.duelsHint(name)}</p>
      <ul>
        {duels.slice(0, all ? undefined : SHOWN).map((d) => (
          <li key={d.b}>
            <b className="num">{d.aCloser}</b>
            <span className={styles.bar} aria-hidden="true">
              <span className={styles.own} style={{ flexGrow: d.aCloser }} />
              <span style={{ flexGrow: d.even }} />
              <span
                className={styles.own}
                style={{ ...pieceColour(mark(d.b).piece), flexGrow: d.bCloser }}
              />
            </span>
            <b className="num">{d.bCloser}</b>
            <span className={styles.other}>
              <Token mark={mark(d.b)} size="sm" />
              <span>{names.get(d.b)}</span>
            </span>
          </li>
        ))}
      </ul>
      {!all && duels.length > SHOWN && (
        <button type="button" className="btn btn-quiet" onClick={() => setAll(true)}>
          {t.stats.others(duels.length - SHOWN)}
        </button>
      )}
    </div>
  );
}
