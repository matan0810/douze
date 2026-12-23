import type { ReactNode } from 'react';
import type { Show } from '../stage/look';
import { StageBall } from '../stage/StageBall';
import styles from './StagePage.module.css';

interface Props {
  /** Over the ball: which year, which stage. */
  bar?: ReactNode;
  /** What the ball shows. */
  show: Show;
  /** The words under the ball. */
  words: ReactNode;
  /** Everything after the stage: under it on a phone, beside it on a wide screen. */
  children?: ReactNode;
}

/** A page that opens on the ball: who or what it is about, and the details after it. */
export function StagePage({ bar, show, words, children }: Props) {
  return (
    <div className={children ? `${styles.page} ${styles.beside}` : styles.page}>
      {bar && <div className={styles.bar}>{bar}</div>}
      <div className={styles.columns}>
        <div className={styles.stage}>
          <StageBall show={show} className={styles.ball} />
          <div className={styles.words}>{words}</div>
        </div>
        {children && <div className={styles.rest}>{children}</div>}
      </div>
    </div>
  );
}
