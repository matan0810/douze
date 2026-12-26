import { useI18n } from '../i18n/context';
import styles from './StageNav.module.css';

export interface StageLink {
  label: string;
  href: string;
  on: boolean;
}

/** The stages of a year: the final by itself, first and in gold, and the lesser ones after it. */
export function StageNav({ final, others }: { final: StageLink; others: readonly StageLink[] }) {
  const { t } = useI18n();
  const link = ({ label, href, on }: StageLink, look = '') => (
    <a
      href={href}
      className={`${look} ${on ? styles.on : ''}`}
      aria-current={on ? 'page' : undefined}
    >
      {label}
    </a>
  );
  return (
    <nav className={styles.nav} aria-label={t.stage.label}>
      {link(final, styles.final)}
      <ul className={styles.others}>
        {others.map((stage) => (
          <li key={stage.href}>{link(stage, styles.other)}</li>
        ))}
      </ul>
    </nav>
  );
}

/** The final's name where it is what the page is about, and there is nowhere else to go. */
export function FinalMark() {
  const { t } = useI18n();
  return <span className={`${styles.final} ${styles.on}`}>{t.stage.final}</span>;
}
