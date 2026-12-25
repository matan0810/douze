import { useI18n } from '../../i18n/context';
import list from '../groups/Groups.module.css';
import styles from './Overview.module.css';

export interface ErrorLine {
  what: string;
  count: number;
  lastAt: number;
}

/** Failures of one sort, newest first, or a line that says there were none. */
export function ErrorList({
  title,
  none,
  lines,
}: {
  title: string;
  none: string;
  lines: readonly ErrorLine[];
}) {
  const { language } = useI18n();
  const when = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
  if (lines.length === 0) return <p className={list.muted}>{none}</p>;
  return (
    <>
      <h3 className={styles.sub}>{title}</h3>
      <ul className={list.log}>
        {lines.map(({ what, count, lastAt }) => (
          <li key={what}>
            <span className={list.muted}>{when.format(lastAt)}</span> <bdi dir="ltr">{what}</bdi>{' '}
            <span className="num">×{count}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
