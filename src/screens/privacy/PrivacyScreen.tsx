import { useI18n } from '../../i18n/context';
import { PRIVACY } from '../../i18n/privacy';
import { PageTitle } from '../../ui/PageTitle';
import styles from './PrivacyScreen.module.css';
import { PrivacyTable } from './PrivacyTable';
import { RichText } from './RichText';

/** What is kept about a person, for how long, and how to delete it (`i18n/privacy.ts`). */
export function PrivacyScreen() {
  const { t, language } = useI18n();
  const { summary, sections, updated } = PRIVACY[language];
  return (
    <div className={styles.page}>
      <PageTitle title={t.privacy.title} />
      <div className={styles.sections}>
        <p className={styles.summary}>
          <RichText text={summary} />
        </p>
        {sections.map(({ heading, text, table, list }) => (
          <section key={heading} className={styles.section}>
            <h2 className="section-label">{heading}</h2>
            {text && (
              <p>
                <RichText text={text} />
              </p>
            )}
            {table && <PrivacyTable {...table} />}
            {list && (
              <ul>
                {list.map((item) => (
                  <li key={item}>
                    <RichText text={item} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <p className={styles.updated}>{updated}</p>
      </div>
    </div>
  );
}
