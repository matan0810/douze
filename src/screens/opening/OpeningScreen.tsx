import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { Wordmark } from '../../ui/Wordmark';
import { SignInButton } from '../groups/SignInButton';
import styles from './OpeningScreen.module.css';

/** All there is before signing in: what this is, and the one way in. */
export function OpeningScreen() {
  const { t } = useI18n();
  return (
    <div className={`${styles.page} rise`}>
      <h1 className={styles.title}>
        <Wordmark size="hero" />
      </h1>
      <p className={styles.slogan}>{t.slogan}</p>
      <p className={styles.lead}>{t.opening.lead}</p>
      <div className={styles.way}>
        <SignInButton />
      </div>
      <p className={styles.small}>{t.opening.invited}</p>
      <a className={`${styles.small} ${styles.privacy}`} href={routeHash({ name: 'privacy' })}>
        {t.privacy.link}
      </a>
    </div>
  );
}
