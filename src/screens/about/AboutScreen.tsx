import { useI18n } from '../../i18n/context';
import { PageTitle } from '../../ui/PageTitle';
import { PrivacyLink } from '../../ui/PrivacyLink';
import rows from '../../ui/Rows.module.css';
import styles from './AboutScreen.module.css';

/** What the site is, its version, privacy, and thanks to whoever's work it uses. */
export function AboutScreen() {
  const { t } = useI18n();
  return (
    <div className={styles.page}>
      <PageTitle title={t.about.title} lead={t.about.lead} />
      <div className={rows.box}>
        <div className={rows.row}>
          {t.about.version}
          <bdi className={`num ${styles.version}`}>{__APP_VERSION__}</bdi>
        </div>
        <PrivacyLink className={rows.row}>
          {t.privacy}
          <span className={styles.arrow} aria-hidden="true" />
        </PrivacyLink>
      </div>
      <section className={styles.thanks}>
        <h2 className="section-label">{t.about.thanks}</h2>
        <p>{t.about.credits}</p>
        <p>{t.about.fans}</p>
      </section>
    </div>
  );
}
