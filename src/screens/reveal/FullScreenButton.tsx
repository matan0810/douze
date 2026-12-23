import { useFullScreen } from '../../hooks/useFullScreen';
import { useI18n } from '../../i18n/context';
import { Icon } from '../../ui/Icon';
import styles from './Wide.module.css';

/** The ceremony on the whole screen, for a room watching together. */
export function FullScreenButton() {
  const { t } = useI18n();
  const { on, toggle } = useFullScreen();
  if (!toggle) return null;
  return (
    <div className={styles.corner}>
      <button type="button" className={styles.full} onClick={toggle}>
        <Icon name={on ? 'small' : 'full'} size={16} />
        {on ? t.studio.exit : t.studio.full}
      </button>
      <span className={styles.keys}>{t.studio.keys}</span>
    </div>
  );
}
