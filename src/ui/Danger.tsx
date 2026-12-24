import type { ReactNode } from 'react';
import { useI18n } from '../i18n/context';
import styles from './Danger.module.css';

/**
 * The one place on a page for what cannot be undone, or changes what others already see:
 * closed until asked for, and marked as dangerous.
 */
export function Danger({ warning, children }: { warning: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <details className={styles.danger}>
      <summary>{t.accountPage.danger}</summary>
      <div className={styles.body}>
        <p className={styles.warning}>{warning}</p>
        {children}
      </div>
    </details>
  );
}
