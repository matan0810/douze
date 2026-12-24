import { useEffect, useEffectEvent, useState } from 'react';
import { dwell, TOP, type Scene } from '../../domain/ceremony';
import { routeHash } from '../../domain/routes';
import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { useStage } from '../../stage/context';
import { Icon } from '../../ui/Icon';
import { useCast } from './cast';
import { HoldButton } from './HoldButton';
import styles from './Reveal.module.css';

interface Props {
  scene: Scene;
  next: Scene | undefined;
  /** A card is open: nothing moves on behind it. */
  paused: boolean;
  onNext: () => void;
  /** Past the countries on their way: to the first ten, and from there to the winner. */
  onSkip: () => void;
  onAgain: () => void;
}

/**
 * The way on from a scene, always in the same place under the thumb. The show goes on by
 * itself, and the button fills as the time runs; it can be pressed at once, held or skipped.
 */
export function Actions({ scene, next, paused, onNext, onSkip, onAgain }: Props) {
  const { t } = useI18n();
  const { game } = useCast();
  const still = useMedia('(prefers-reduced-motion: reduce)');
  const [held, setHeld] = useState(false);
  // Someone who asked for less motion goes on by hand.
  const time = still ? undefined : dwell(scene);
  const runs = time !== undefined && !paused && !held;
  const advance = useEffectEvent(onNext);
  useEffect(() => {
    if (!runs) return undefined;
    const timer = setTimeout(() => advance(), time);
    return () => clearTimeout(timer);
  }, [runs, time, scene]);

  if (scene.kind === 'drum') return <HoldButton label={t.reveal.hold} onLit={onNext} />;
  if (scene.kind === 'all')
    return (
      <div className={styles.two}>
        <button type="button" className={styles.side} onClick={onAgain}>
          {t.reveal.again}
        </button>
        <a
          className="stage-cta"
          href={routeHash({ name: 'final', year: game.year, view: 'table' })}
        >
          {t.reveal.toResults}
        </a>
      </div>
    );

  const label = () => {
    if (scene.kind === 'intro') return t.reveal.start;
    if (next?.kind === 'country') return t.reveal.place(next.place);
    if (next?.kind === 'winner') return t.reveal.whoWon;
    if (next?.kind === 'drum') return t.reveal.toDrum;
    if (scene.kind === 'winner') return t.reveal.toPlayers;
    return t.reveal.everyone;
  };
  return (
    <div className={styles.two}>
      {time !== undefined && (
        <button
          type="button"
          className={`${styles.side} ${styles.hush}`}
          aria-label={held ? t.reveal.play : t.reveal.pause}
          onClick={() => setHeld(!held)}
        >
          <Icon name={held ? 'play' : 'pause'} size={20} />
        </button>
      )}
      {scene.kind === 'person' && <Clap key={scene.rank} />}
      <button type="button" className={`stage-cta ${styles.next}`} onClick={onNext}>
        {runs && (
          <span
            key={scene.kind === 'country' ? scene.place : scene.kind}
            className={styles.time}
            style={{ animationDuration: `${time}ms` }}
          />
        )}
        <span className={styles.label}>{label()}</span>
      </button>
      {scene.kind === 'country' && (
        <button
          type="button"
          className={`${styles.side} ${styles.skip}`}
          aria-label={scene.place > TOP ? t.reveal.skipToTop : t.reveal.skipToWinner}
          onClick={onSkip}
        >
          {t.reveal.skip}
        </button>
      )}
    </div>
  );
}

/** Applause for whoever is on the stage; it stays on this phone. */
function Clap() {
  const { t } = useI18n();
  const stage = useStage();
  const [claps, setClaps] = useState(0);
  return (
    <button
      type="button"
      className={styles.side}
      onClick={() => {
        setClaps(claps + 1);
        stage.cheer();
      }}
    >
      {claps ? t.reveal.claps(claps) : t.reveal.clap}
    </button>
  );
}
