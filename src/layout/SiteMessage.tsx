import { useI18n } from '../i18n/context';
import { useSite } from '../state/site';
import styles from './SiteMessage.module.css';

/** What the site's admin tells everyone, at the top of the page until its time is over. */
export function SiteMessage() {
  const { language, t } = useI18n();
  const { message } = useSite().news;
  if (!message) return null;
  const english = language.startsWith('en') ? message.en : null;
  return (
    <aside className={styles.message} aria-label={t.siteMessage}>
      <p lang={english ? 'en' : 'he'} dir="auto">
        {english ?? message.he}
      </p>
    </aside>
  );
}
