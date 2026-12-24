import { useI18n } from '../../i18n/context';
import { useStage } from '../../stage/context';
import { useCast } from './cast';
import styles from './Reveal.module.css';
import { useClaps } from './useClaps';

/** Applause for whoever is on the stage: the count is the whole group's, and so is the light. */
export function Clap({ players }: { players: readonly string[] }) {
  const { t } = useI18n();
  const { game } = useCast();
  const stage = useStage();
  const { count, clap } = useClaps(game.year, players, () => stage.cheer());
  return (
    <button
      type="button"
      className={styles.side}
      onClick={() => {
        clap();
        stage.cheer();
      }}
    >
      {count ? t.reveal.claps(count) : t.reveal.clap}
    </button>
  );
}
