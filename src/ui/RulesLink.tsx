import { routeHash } from '../domain/routes';
import { useI18n } from '../i18n/context';
import { Icon } from './Icon';
import styles from './RulesLink.module.css';

/** The way to the rules from where a person wonders about them: quiet, under what they do there. */
export function RulesLink() {
  const { t } = useI18n();
  return (
    <a className={styles.link} href={routeHash({ name: 'guide', at: 'scoring' })}>
      <Icon name="help" size={18} />
      {t.guide.rules}
    </a>
  );
}
