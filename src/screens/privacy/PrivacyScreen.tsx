import { useI18n } from '../../i18n/context';
import { PageTitle } from '../../ui/PageTitle';
import styles from './PrivacyScreen.module.css';

/**
 * What is kept about a person, for how long, and how to delete it (SERVER.md in the template,
 * "Sign-in"). The text is written from `SECURITY.md`; a change to what is stored changes both.
 */
export function PrivacyScreen() {
  const { t } = useI18n();
  return (
    <div className={styles.page}>
      <PageTitle
        eyebrow={t.eyebrow.privacy}
        start={t.privacy.titleStart}
        end={t.privacy.titleEnd}
        lead={t.privacy.lead}
      />
      <div className={styles.sections}>
        {t.privacy.sections.map((section) => (
          <section key={section.title} className={styles.section}>
            <h2 className="section-label">{section.title}</h2>
            <p>{section.text}</p>
          </section>
        ))}
        <p className={styles.contact}>
          <a href="https://github.com/matan0810/douze/issues">{t.privacy.contact}</a>
        </p>
      </div>
    </div>
  );
}
