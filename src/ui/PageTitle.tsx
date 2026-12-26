import type { ReactNode } from 'react';
import { fit } from '../stage/fit';
import styles from './PageTitle.module.css';

interface Props {
  title: string;
  lead?: ReactNode;
  /** A small button right beside the name, about the name itself. */
  beside?: ReactNode;
  /** A way back, or a control that belongs to the whole page. */
  aside?: ReactNode;
}

/** The heading of a page with no ball on it: its name, large, in the light the ball left. */
export function PageTitle({ title, lead, beside, aside }: Props) {
  return (
    <div className={`${styles.title} rise`}>
      <div className={styles.name}>
        <h1 className="stage-title" style={{ fontSize: fit(title, 88) }}>
          {title}
        </h1>
        {beside}
      </div>
      {lead && <p className={styles.lead}>{lead}</p>}
      {aside}
    </div>
  );
}
