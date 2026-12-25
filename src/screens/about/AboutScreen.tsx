import type { ReactNode } from 'react';
import { SUPPORT } from '../../../shared/privacyPage';
import { useI18n } from '../../i18n/context';
import { PageTitle } from '../../ui/PageTitle';
import { PrivacyLink } from '../../ui/PrivacyLink';
import rows from '../../ui/Rows.module.css';
import styles from './AboutScreen.module.css';

/** The releases, each with what changed in it: the CHANGELOG, published by the deploy. */
const NEWS = 'https://github.com/matan0810/douze/releases';

/** What the site is, its version, and the ways out of it: news, privacy, contact, thanks. */
export function AboutScreen() {
  const { t } = useI18n();
  const leads = (label: ReactNode) => (
    <>
      {label}
      <span className={styles.arrow} aria-hidden="true" />
    </>
  );
  return (
    <div className={styles.page}>
      <PageTitle title={t.about.title} lead={t.about.lead} />
      <div className={rows.box}>
        <div className={rows.row}>
          {t.about.version}
          <bdi className={`num ${styles.version}`}>{__APP_VERSION__}</bdi>
        </div>
        <a className={rows.row} href={NEWS} target="_blank" rel="noreferrer">
          {leads(t.about.news)}
        </a>
        <PrivacyLink className={rows.row}>{leads(t.privacy)}</PrivacyLink>
        <a className={rows.row} href={`mailto:${SUPPORT}?subject=${t.brand}`}>
          {leads(t.about.contact)}
        </a>
      </div>
      <section className={styles.thanks}>
        <h2 className="section-label">{t.about.thanks}</h2>
        <p>{t.about.credits}</p>
        <p>{t.about.fans}</p>
      </section>
    </div>
  );
}
