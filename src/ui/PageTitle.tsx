import type { ReactNode } from 'react';
import { fit } from '../stage/fit';
import styles from './PageTitle.module.css';

interface Props {
  title: string;
  lead?: ReactNode;
  /** A way back, or a control that belongs to the whole page. */
  aside?: ReactNode;
}

/** The heading of a page with no ball on it: its name, large, in the light the ball left. */
export function PageTitle({ title, lead, aside }: Props) {
  return (
    <div className={`${styles.title} rise`}>
      <h1 className="stage-title" style={{ fontSize: fit(title, 88) }}>
        {title}
      </h1>
      {lead && <p className={styles.lead}>{lead}</p>}
      {aside}
    </div>
  );
}
