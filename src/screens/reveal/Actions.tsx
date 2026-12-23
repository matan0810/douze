import { useEffect, useEffectEvent, useState } from 'react';
import { TAPPED, type Scene } from '../../domain/ceremony';
import { routeHash } from '../../domain/routes';
import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { useStage } from '../../stage/context';
import { useCast } from './cast';
import { HoldButton } from './HoldButton';
import styles from './Reveal.module.css';

/** How long each of the countries before the first ten stands on the stage, in ms. */
const PACE = 950;

interface Props {
  scene: Scene;
  next: Scene | undefined;
  /** A card is open: nothing moves on behind it. */
  paused: boolean;
  onNext: () => void;
  onSkip: (place: number) => void;
  onAgain: () => void;
}

/** The way on from a scene, always in the same place under the thumb. */
export function Actions({ scene, next, paused, onNext, onSkip, onAgain }: Props) {
  const { t } = useI18n();
  const { game } = useCast();
  const still = useMedia('(prefers-reduced-motion: reduce)');
  const place = scene.kind === 'country' ? scene.place : 0;
  // Someone who asked for less motion taps through all of them.
  const runs = place > TAPPED && !paused && !still;
  const advance = useEffectEvent(onNext);
  useEffect(() => {
    if (!runs) return undefined;
    const timer = setTimeout(() => advance(), PACE);
    return () => clearTimeout(timer);
  }, [runs, place]);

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
    if (scene.kind === 'country' && place > TAPPED) return t.reveal.skip;
    if (next?.kind === 'country') return t.reveal.place(next.place);
    if (next?.kind === 'winner') return t.reveal.whoWon;
    if (scene.kind === 'winner') return t.reveal.toPlayers;
    if (scene.kind === 'rest') return t.reveal.toFirst;
    if (next?.kind === 'drum') return t.reveal.toDrum;
    if (next?.kind === 'all') return t.reveal.everyone;
    return t.reveal.toSecond;
  };
  const go = (
    <button
      type="button"
      className="stage-cta"
      onClick={() => (place > TAPPED ? onSkip(TAPPED) : onNext())}
    >
      {label()}
    </button>
  );
  if (scene.kind !== 'person') return go;
  return (
    <div className={styles.two}>
      <Clap key={scene.rank} />
      {go}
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
