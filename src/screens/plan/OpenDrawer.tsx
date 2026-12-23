import { Fragment } from 'react';
import { countryById } from '../../domain/archive';
import type { Drawer } from '../../domain/plan';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import styles from './Plan.module.css';

interface Props {
  drawer: Drawer;
  songs: readonly string[];
  onSlot: (index: number) => void;
}

/** A drawer's songs with a "here" between each two: where the song on stage goes. */
export function OpenDrawer({ drawer, songs, onSlot }: Props) {
  const { t, language } = useI18n();
  const slot = (index: number) => (
    <li>
      <button
        type="button"
        className={styles.slot}
        aria-label={t.plan.slot(index + 1)}
        onClick={() => onSlot(index)}
      >
        {t.plan.here}
      </button>
    </li>
  );
  return (
    <ol className={`${styles.open} ${styles[drawer]}`} aria-label={t.plan.drawer[drawer]}>
      {slot(0)}
      {songs.map((id, i) => (
        <Fragment key={id}>
          <li className={styles.song}>
            <Flag country={countryById.get(id)} size="xl" />
            {countryById.get(id)?.name[language] ?? id}
          </li>
          {slot(i + 1)}
        </Fragment>
      ))}
    </ol>
  );
}
