import { useEffect } from 'react';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import { useI18n } from '../../i18n/context';
import { applaud, prepareApplause } from '../../stage/applause';
import { useStage } from '../../stage/context';
import { Icon } from '../../ui/Icon';
import styles from './Reveal.module.css';

const isOn = (value: unknown) => (typeof value === 'boolean' ? value : undefined);

/**
 * Applause for whoever is on the stage: light, and a sound this device can silence for good.
 * It is of the moment: nothing is counted, sent or kept.
 */
export function Clap() {
  const { t } = useI18n();
  const stage = useStage();
  const [sound, setSound] = useLocalStorage('eurorank:sound', true, isOn);
  useEffect(() => {
    if (sound) void prepareApplause();
  }, [sound]);
  return (
    <>
      <button
        type="button"
        className={styles.sound}
        aria-label={sound ? t.reveal.mute : t.reveal.unmute}
        onClick={() => setSound(!sound)}
      >
        <Icon name={sound ? 'sound' : 'silent'} size={20} />
      </button>
      <button
        type="button"
        className={styles.side}
        onClick={() => {
          stage.cheer();
          if (sound) void applaud(0.9);
        }}
      >
        {t.reveal.clap}
      </button>
    </>
  );
}
