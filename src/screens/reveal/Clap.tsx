import { useLocalStorage } from '../../hooks/useLocalStorage';
import { useI18n } from '../../i18n/context';
import { applaud } from '../../stage/applause';
import { useStage } from '../../stage/context';
import { Icon } from '../../ui/Icon';
import { useCast } from './cast';
import styles from './Reveal.module.css';
import { useClaps } from './useClaps';

const isOn = (value: unknown) => (typeof value === 'boolean' ? value : undefined);

/**
 * Applause for whoever is on the stage: the count is the whole group's, and so are the light
 * and the sound, which this device can silence for good.
 */
export function Clap({ players }: { players: readonly string[] }) {
  const { t } = useI18n();
  const { game } = useCast();
  const stage = useStage();
  const [sound, setSound] = useLocalStorage('eurorank:sound', true, isOn);
  const { count, clap } = useClaps(game.year, players, () => {
    stage.cheer();
    if (sound) applaud(14, 1.4);
  });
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
          clap();
          stage.cheer();
          if (sound) applaud(5, 0.35);
        }}
      >
        {count ? t.reveal.claps(count) : t.reveal.clap}
      </button>
    </>
  );
}
